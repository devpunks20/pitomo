package handlers

import (
	"encoding/json"
	"net/http"
	"os"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/go-rshok/pitomo/backend/internal/apperrors"
	"github.com/go-rshok/pitomo/backend/internal/config"
	"github.com/go-rshok/pitomo/backend/internal/models"
	"github.com/go-rshok/pitomo/backend/internal/settings"
)

type InternalHandler struct {
	pool     *pgxpool.Pool
	cfg      *config.Config
	settings *settings.Store
}

func NewInternalHandler(pool *pgxpool.Pool, cfg *config.Config) *InternalHandler {
	return &InternalHandler{pool: pool, cfg: cfg, settings: settings.NewStore(pool)}
}

func (h *InternalHandler) GetOCRSettings(w http.ResponseWriter, r *http.Request) {
	cfg, err := h.settings.GetOCR(r.Context())
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, cfg)
}

type claimRequest struct {
	WorkerID string `json:"worker_id"`
}

type scanJob struct {
	ID       string `json:"id"`
	FilePath string `json:"file_path"`
	UserID   int64  `json:"user_id"`
}

func (h *InternalHandler) ClaimScan(w http.ResponseWriter, r *http.Request) {
	var req claimRequest
	_ = json.NewDecoder(r.Body).Decode(&req)
	workerID := req.WorkerID
	if workerID == "" {
		hostname, _ := os.Hostname()
		workerID = hostname
	}

	tx, err := h.pool.Begin(r.Context())
	if err != nil {
		writeInternalError(w, err)
		return
	}
	defer tx.Rollback(r.Context())

	var job scanJob
	err = tx.QueryRow(r.Context(), `
		SELECT id, file_path, user_id FROM passport_scans
		WHERE status = 'pending'
		ORDER BY created_at ASC
		FOR UPDATE SKIP LOCKED
		LIMIT 1
	`).Scan(&job.ID, &job.FilePath, &job.UserID)
	if err != nil {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	lease := time.Duration(h.cfg.JobLeaseSecs) * time.Second
	_, err = tx.Exec(r.Context(), `
		UPDATE passport_scans
		SET status = 'processing', worker_id = $2, started_at = NOW(), updated_at = NOW()
		WHERE id = $1
	`, job.ID, workerID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	_ = lease
	if err := tx.Commit(r.Context()); err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, job)
}

type heartbeatRequest struct {
	WorkerID string `json:"worker_id"`
}

func (h *InternalHandler) HeartbeatScan(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if _, err := uuid.Parse(id); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidID)
		return
	}
	_, err := h.pool.Exec(r.Context(), `UPDATE passport_scans SET updated_at = NOW() WHERE id = $1 AND status = 'processing'`, id)
	if err != nil {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeScanNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type completeScanRequest struct {
	WorkerID     string                   `json:"worker_id"`
	PetHints     map[string]string        `json:"pet_hints"`
	Vaccinations []map[string]string      `json:"vaccinations"`
	Treatments   []map[string]string      `json:"treatments"`
	Pages        []map[string]interface{} `json:"pages"`
}

func (h *InternalHandler) CompleteScan(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if _, err := uuid.Parse(id); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidID)
		return
	}
	var body completeScanRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidBody)
		return
	}
	ocrResult, _ := json.Marshal(map[string]any{
		"pet_hints":    body.PetHints,
		"vaccinations": body.Vaccinations,
		"treatments":   body.Treatments,
	})
	_, err := h.pool.Exec(r.Context(), `
		UPDATE passport_scans
		SET status = 'completed', completed_at = NOW(), updated_at = NOW(), error_message = '', ocr_result = $2
		WHERE id = $1
	`, id, ocrResult)
	if err != nil {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeScanNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type failScanRequest struct {
	WorkerID string `json:"worker_id"`
	Error    string `json:"error"`
}

func (h *InternalHandler) FailScan(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if _, err := uuid.Parse(id); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidID)
		return
	}
	var body failScanRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidBody)
		return
	}
	_, err := h.pool.Exec(r.Context(), `
		UPDATE passport_scans SET status = 'failed', error_message = $2, updated_at = NOW()
		WHERE id = $1
	`, id, body.Error)
	if err != nil {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeScanNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *InternalHandler) CreateScanStub(w http.ResponseWriter, r *http.Request) {
	var body struct {
		UserID   int64  `json:"user_id"`
		FilePath string `json:"file_path"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.FilePath == "" {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeFilePathRequired)
		return
	}
	var scan models.PassportScan
	err := h.pool.QueryRow(r.Context(), `
		INSERT INTO passport_scans (user_id, file_path, status)
		VALUES ($1, $2, 'pending')
		RETURNING id, user_id, status, file_path, created_at, updated_at
	`, body.UserID, body.FilePath).Scan(&scan.ID, &scan.UserID, &scan.Status, &scan.FilePath, &scan.CreatedAt, &scan.UpdatedAt)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, scan)
}
