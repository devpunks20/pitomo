package handlers

import (
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/go-rshok/pitomo/backend/internal/apperrors"
	"github.com/go-rshok/pitomo/backend/internal/config"
	"github.com/go-rshok/pitomo/backend/internal/middleware"
	"github.com/go-rshok/pitomo/backend/internal/models"
)

type PassportScansHandler struct {
	pool      *pgxpool.Pool
	scanDir   string
	maxUpload int64
}

func NewPassportScansHandler(pool *pgxpool.Pool, cfg *config.Config) *PassportScansHandler {
	return &PassportScansHandler{
		pool:      pool,
		scanDir:   cfg.PassportScanDir,
		maxUpload: int64(cfg.MaxUploadMB) * 1024 * 1024,
	}
}

func (h *PassportScansHandler) Upload(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())

	r.Body = http.MaxBytesReader(w, r.Body, h.maxUpload)
	if err := r.ParseMultipartForm(h.maxUpload); err != nil {
		ct := strings.ToLower(r.Header.Get("Content-Type"))
		if !strings.HasPrefix(ct, "multipart/") {
			writeErrorCode(w, http.StatusBadRequest, apperrors.CodePassportFieldRequired)
			return
		}
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeFileTooLarge)
		return
	}

	file, header, err := r.FormFile("passport")
	if err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodePassportFieldRequired)
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	if ext == "" {
		exts, _ := mime.ExtensionsByType(header.Header.Get("Content-Type"))
		if len(exts) > 0 {
			ext = exts[0]
		}
	}
	switch ext {
	case ".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf":
	default:
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeUnsupportedFileType)
		return
	}

	scanID := uuid.New().String()
	dir := filepath.Join(h.scanDir, "users", strconv.FormatInt(userID, 10))
	if err := os.MkdirAll(dir, 0o755); err != nil {
		writeInternalError(w, err)
		return
	}

	filename := scanID + ext
	fullPath := filepath.Join(dir, filename)
	out, err := os.Create(fullPath)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	if _, err := io.Copy(out, file); err != nil {
		out.Close()
		writeInternalError(w, err)
		return
	}
	out.Close()

	relPath := filepath.ToSlash(filepath.Join("users", strconv.FormatInt(userID, 10), filename))
	var scan models.PassportScan
	err = h.pool.QueryRow(r.Context(), `
		INSERT INTO passport_scans (id, user_id, file_path, status)
		VALUES ($1, $2, $3, 'pending')
		RETURNING id, user_id, status, file_path, created_at, updated_at
	`, scanID, userID, relPath).Scan(
		&scan.ID, &scan.UserID, &scan.Status, &scan.FilePath, &scan.CreatedAt, &scan.UpdatedAt,
	)
	if err != nil {
		_ = os.Remove(fullPath)
		writeInternalError(w, err)
		return
	}

	writeJSON(w, http.StatusCreated, scan)
}

func (h *PassportScansHandler) Get(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id := chi.URLParam(r, "id")
	if _, err := uuid.Parse(id); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidID)
		return
	}

	var scan models.PassportScan
	err := h.pool.QueryRow(r.Context(), `
		SELECT id, user_id, pet_id, status, file_path, error_message, ocr_result, created_at, updated_at, started_at, completed_at
		FROM passport_scans
		WHERE id = $1 AND user_id = $2
	`, id, userID).Scan(
		&scan.ID, &scan.UserID, &scan.PetID, &scan.Status, &scan.FilePath,
		&scan.ErrorMessage, &scan.OCRResult, &scan.CreatedAt, &scan.UpdatedAt,
		&scan.StartedAt, &scan.CompletedAt,
	)
	if err != nil {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeScanNotFound)
		return
	}

	writeJSON(w, http.StatusOK, scan)
}
