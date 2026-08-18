package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/go-rshok/pitomo/backend/internal/apperrors"
	"github.com/go-rshok/pitomo/backend/internal/auth"
	"github.com/go-rshok/pitomo/backend/internal/config"
	"github.com/go-rshok/pitomo/backend/internal/middleware"
	"github.com/go-rshok/pitomo/backend/internal/models"
	"github.com/go-rshok/pitomo/backend/internal/pdf"
)

type PetsHandler struct {
	pool      *pgxpool.Pool
	uploadDir string
	maxUpload int64
	auth      *auth.Service
}

func NewPetsHandler(pool *pgxpool.Pool, cfg *config.Config, authSvc *auth.Service) *PetsHandler {
	return &PetsHandler{
		pool:      pool,
		uploadDir: cfg.UploadDir,
		maxUpload: int64(cfg.MaxUploadMB) * 1024 * 1024,
		auth:      authSvc,
	}
}

const petSelectCols = `
	id, user_id, name, species, breed, birth_date, microchip, notes,
	sex, color, weight_kg, tattoo, passport_number, photo_path, sterilized,
	created_at, updated_at
`

type petPayload struct {
	Name           string               `json:"name"`
	Species        string               `json:"species"`
	Breed          string               `json:"breed"`
	BirthDate      *string              `json:"birth_date"`
	Microchip      string               `json:"microchip"`
	Notes          string               `json:"notes"`
	Sex            string               `json:"sex"`
	Color          string               `json:"color"`
	WeightKg       *float64             `json:"weight_kg"`
	Tattoo         string               `json:"tattoo"`
	PassportNumber string               `json:"passport_number"`
	Sterilized     *bool                `json:"sterilized"`
	Vaccinations   []vaccinationPayload `json:"vaccinations"`
	Treatments     []treatmentPayload   `json:"treatments"`
	Operations     []operationPayload   `json:"operations"`
}

type vaccinationPayload struct {
	VaccineName    string  `json:"vaccine_name"`
	ProductName    string  `json:"product_name"`
	BatchNumber    string  `json:"batch_number"`
	AdministeredAt *string `json:"administered_at"`
	NextDueAt      *string `json:"next_due_at"`
	Veterinarian   string  `json:"veterinarian"`
	Dose           string  `json:"dose"`
	Notes          string  `json:"notes"`
}

type treatmentPayload struct {
	ProductName     string  `json:"product_name"`
	ActiveSubstance string  `json:"active_substance"`
	Dose            string  `json:"dose"`
	AdministeredAt  *string `json:"administered_at"`
	NextDueAt       *string `json:"next_due_at"`
	Veterinarian    string  `json:"veterinarian"`
	TreatmentType   string  `json:"treatment_type"`
	TreatmentName   string  `json:"treatment_name"`
	Notes           string  `json:"notes"`
}

type operationPayload struct {
	Name          string  `json:"name"`
	OperationDate *string `json:"operation_date"`
	Clinic        string  `json:"clinic"`
	Notes         string  `json:"notes"`
}

func (h *PetsHandler) List(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	rows, err := h.pool.Query(r.Context(), `
		SELECT id, name, species, breed, birth_date, photo_path
		FROM pets WHERE user_id = $1 ORDER BY id DESC
	`, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	defer rows.Close()

	pets := make([]models.PetSummary, 0)
	for rows.Next() {
		var p models.PetSummary
		var photoPath string
		if err := rows.Scan(&p.ID, &p.Name, &p.Species, &p.Breed, &p.BirthDate, &photoPath); err != nil {
			writeInternalError(w, err)
			return
		}
		p.AgeYears = models.ComputeAgeYears(p.BirthDate)
		if photoPath != "" {
			p.PhotoURL = petPhotoURL(p.ID)
		}
		pets = append(pets, p)
	}
	writeJSON(w, http.StatusOK, pets)
}

func (h *PetsHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	var body petPayload
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidBody)
		return
	}
	if body.Name == "" {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeNameRequired)
		return
	}

	birthDate, err := parseOptionalDate(body.BirthDate)
	if err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidBirthDate)
		return
	}
	sterilized := false
	if body.Sterilized != nil {
		sterilized = *body.Sterilized
	}

	tx, err := h.pool.Begin(r.Context())
	if err != nil {
		writeInternalError(w, err)
		return
	}
	defer tx.Rollback(r.Context())

	var p models.Pet
	err = tx.QueryRow(r.Context(), `
		INSERT INTO pets (
			user_id, name, species, breed, birth_date, microchip, notes,
			sex, color, weight_kg, tattoo, passport_number, sterilized
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
		RETURNING `+petSelectCols,
		userID, body.Name, body.Species, body.Breed, birthDate, body.Microchip, body.Notes,
		body.Sex, body.Color, body.WeightKg, body.Tattoo, body.PassportNumber, sterilized,
	).Scan(
		&p.ID, &p.UserID, &p.Name, &p.Species, &p.Breed, &p.BirthDate, &p.Microchip, &p.Notes,
		&p.Sex, &p.Color, &p.WeightKg, &p.Tattoo, &p.PassportNumber, &p.PhotoPath, &p.Sterilized,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		writeInternalError(w, err)
		return
	}

	if err := h.replaceRelatedRecords(r.Context(), tx, p.ID, body); err != nil {
		writePetRelatedError(w, err)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		writeInternalError(w, err)
		return
	}

	pet, err := h.loadPetFull(r.Context(), p.ID, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, pet)
}

func (h *PetsHandler) Get(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parsePetID(w, r)
	if !ok {
		return
	}
	pet, err := h.loadPetFull(r.Context(), id, userID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeErrorCode(w, http.StatusNotFound, apperrors.CodePetNotFound)
			return
		}
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, pet)
}

func (h *PetsHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parsePetID(w, r)
	if !ok {
		return
	}
	var body petPayload
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidBody)
		return
	}
	if body.Name == "" {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeNameRequired)
		return
	}

	birthDate, err := parseOptionalDate(body.BirthDate)
	if err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidBirthDate)
		return
	}
	sterilized := false
	if body.Sterilized != nil {
		sterilized = *body.Sterilized
	}

	tx, err := h.pool.Begin(r.Context())
	if err != nil {
		writeInternalError(w, err)
		return
	}
	defer tx.Rollback(r.Context())

	var p models.Pet
	err = tx.QueryRow(r.Context(), `
		UPDATE pets SET
			name = $3, species = $4, breed = $5, birth_date = $6, microchip = $7, notes = $8,
			sex = $9, color = $10, weight_kg = $11, tattoo = $12, passport_number = $13,
			sterilized = $14, updated_at = NOW()
		WHERE id = $1 AND user_id = $2
		RETURNING `+petSelectCols,
		id, userID, body.Name, body.Species, body.Breed, birthDate, body.Microchip, body.Notes,
		body.Sex, body.Color, body.WeightKg, body.Tattoo, body.PassportNumber, sterilized,
	).Scan(
		&p.ID, &p.UserID, &p.Name, &p.Species, &p.Breed, &p.BirthDate, &p.Microchip, &p.Notes,
		&p.Sex, &p.Color, &p.WeightKg, &p.Tattoo, &p.PassportNumber, &p.PhotoPath, &p.Sterilized,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeErrorCode(w, http.StatusNotFound, apperrors.CodePetNotFound)
			return
		}
		writeInternalError(w, err)
		return
	}

	if err := h.replaceRelatedRecords(r.Context(), tx, p.ID, body); err != nil {
		writePetRelatedError(w, err)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		writeInternalError(w, err)
		return
	}

	pet, err := h.loadPetFull(r.Context(), p.ID, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, pet)
}

func (h *PetsHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parsePetID(w, r)
	if !ok {
		return
	}
	res, err := h.pool.Exec(r.Context(), `DELETE FROM pets WHERE id = $1 AND user_id = $2`, id, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	if res.RowsAffected() == 0 {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodePetNotFound)
		return
	}
	_ = os.RemoveAll(filepath.Join(h.uploadDir, "pets", strconv.FormatInt(id, 10)))
	w.WriteHeader(http.StatusNoContent)
}

func (h *PetsHandler) UploadPhoto(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parsePetID(w, r)
	if !ok {
		return
	}

	var exists bool
	err := h.pool.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM pets WHERE id = $1 AND user_id = $2)`, id, userID).Scan(&exists)
	if err != nil || !exists {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodePetNotFound)
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, h.maxUpload)
	if err := r.ParseMultipartForm(h.maxUpload); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeFileTooLarge)
		return
	}

	file, header, err := r.FormFile("photo")
	if err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodePhotoFieldRequired)
		return
	}
	defer file.Close()

	ext, ok := detectImageExt(file, header.Filename, header.Header.Get("Content-Type"))
	if !ok {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeUnsupportedImageType)
		return
	}

	dir := filepath.Join(h.uploadDir, "pets", strconv.FormatInt(id, 10))
	if err := os.MkdirAll(dir, 0o755); err != nil {
		writeInternalError(w, err)
		return
	}

	filename := "photo" + ext
	fullPath := filepath.Join(dir, filename)
	out, err := os.Create(fullPath)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	defer out.Close()
	if _, err := io.Copy(out, file); err != nil {
		writeInternalError(w, err)
		return
	}

	relPath := filepath.ToSlash(filepath.Join("pets", strconv.FormatInt(id, 10), filename))
	_, err = h.pool.Exec(r.Context(), `UPDATE pets SET photo_path = $2, updated_at = NOW() WHERE id = $1`, id, relPath)
	if err != nil {
		writeInternalError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"photo_url":  petPhotoURL(id),
		"photo_path": relPath,
	})
}

func (h *PetsHandler) GetPhoto(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parsePetID(w, r)
	if !ok {
		return
	}

	var photoPath string
	err := h.pool.QueryRow(r.Context(), `
		SELECT photo_path FROM pets WHERE id = $1 AND user_id = $2
	`, id, userID).Scan(&photoPath)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeErrorCode(w, http.StatusNotFound, apperrors.CodePhotoNotFound)
			return
		}
		writeInternalError(w, err)
		return
	}
	if photoPath == "" {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodePhotoNotFound)
		return
	}

	fullPath := filepath.Join(h.uploadDir, filepath.FromSlash(photoPath))
	http.ServeFile(w, r, fullPath)
}

func (h *PetsHandler) ExportPassportPDF(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parsePetID(w, r)
	if !ok {
		return
	}

	pet, err := h.loadPetFull(r.Context(), id, userID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeErrorCode(w, http.StatusNotFound, apperrors.CodePetNotFound)
			return
		}
		writeInternalError(w, err)
		return
	}
	owner, err := h.auth.GetUserByID(r.Context(), userID)
	if err != nil {
		writeErrorCode(w, http.StatusInternalServerError, apperrors.CodeOwnerNotFound)
		return
	}

	data, err := pdf.GeneratePassport(owner, pet)
	if err != nil {
		writeInternalError(w, err)
		return
	}

	filename := fmt.Sprintf("pitomo-passport-%s.pdf", sanitizeFilename(pet.Name))
	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}

func (h *PetsHandler) loadPetFull(ctx context.Context, id, userID int64) (*models.Pet, error) {
	var p models.Pet
	err := h.pool.QueryRow(ctx, `
		SELECT `+petSelectCols+`
		FROM pets WHERE id = $1 AND user_id = $2
	`, id, userID).Scan(
		&p.ID, &p.UserID, &p.Name, &p.Species, &p.Breed, &p.BirthDate, &p.Microchip, &p.Notes,
		&p.Sex, &p.Color, &p.WeightKg, &p.Tattoo, &p.PassportNumber, &p.PhotoPath, &p.Sterilized,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	p.AgeYears = models.ComputeAgeYears(p.BirthDate)
	if p.PhotoPath != "" {
		p.PhotoURL = petPhotoURL(p.ID)
	}

	vaccinations, err := h.loadVaccinations(ctx, id)
	if err != nil {
		return nil, err
	}
	treatments, err := h.loadTreatments(ctx, id)
	if err != nil {
		return nil, err
	}
	operations, err := h.loadOperations(ctx, id)
	if err != nil {
		return nil, err
	}
	p.Vaccinations = vaccinations
	p.Treatments = treatments
	p.Operations = operations
	return &p, nil
}

func (h *PetsHandler) loadVaccinations(ctx context.Context, petID int64) ([]models.Vaccination, error) {
	rows, err := h.pool.Query(ctx, `
		SELECT id, pet_id, vaccine_name, product_name, batch_number, administered_at,
		       next_due_at, veterinarian, dose, notes, created_at
		FROM vaccinations WHERE pet_id = $1 ORDER BY administered_at DESC NULLS LAST, id
	`, petID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]models.Vaccination, 0)
	for rows.Next() {
		var v models.Vaccination
		if err := rows.Scan(
			&v.ID, &v.PetID, &v.VaccineName, &v.ProductName, &v.BatchNumber, &v.AdministeredAt,
			&v.NextDueAt, &v.Veterinarian, &v.Dose, &v.Notes, &v.CreatedAt,
		); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, nil
}

func (h *PetsHandler) loadTreatments(ctx context.Context, petID int64) ([]models.Treatment, error) {
	rows, err := h.pool.Query(ctx, `
		SELECT id, pet_id, product_name, active_substance, dose, administered_at,
		       next_due_at, veterinarian, treatment_type, treatment_name, notes, created_at
		FROM treatments WHERE pet_id = $1 ORDER BY administered_at DESC NULLS LAST, id
	`, petID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]models.Treatment, 0)
	for rows.Next() {
		var t models.Treatment
		if err := rows.Scan(
			&t.ID, &t.PetID, &t.ProductName, &t.ActiveSubstance, &t.Dose, &t.AdministeredAt,
			&t.NextDueAt, &t.Veterinarian, &t.TreatmentType, &t.TreatmentName, &t.Notes, &t.CreatedAt,
		); err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, nil
}

func (h *PetsHandler) loadOperations(ctx context.Context, petID int64) ([]models.Operation, error) {
	rows, err := h.pool.Query(ctx, `
		SELECT id, pet_id, name, operation_date, clinic, notes, created_at
		FROM operations WHERE pet_id = $1 ORDER BY operation_date DESC NULLS LAST, id
	`, petID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]models.Operation, 0)
	for rows.Next() {
		var o models.Operation
		if err := rows.Scan(&o.ID, &o.PetID, &o.Name, &o.OperationDate, &o.Clinic, &o.Notes, &o.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	return out, nil
}

func (h *PetsHandler) replaceRelatedRecords(ctx context.Context, tx pgx.Tx, petID int64, body petPayload) error {
	if _, err := tx.Exec(ctx, `DELETE FROM vaccinations WHERE pet_id = $1`, petID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM treatments WHERE pet_id = $1`, petID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM operations WHERE pet_id = $1`, petID); err != nil {
		return err
	}

	for _, v := range body.Vaccinations {
		adminAt, err := parseOptionalDate(v.AdministeredAt)
		if err != nil {
			return fmt.Errorf("invalid vaccination administered_at")
		}
		nextDue, err := parseOptionalDate(v.NextDueAt)
		if err != nil {
			return fmt.Errorf("invalid vaccination next_due_at")
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO vaccinations (
				pet_id, vaccine_name, product_name, batch_number, administered_at,
				next_due_at, veterinarian, dose, notes
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
		`, petID, v.VaccineName, v.ProductName, v.BatchNumber, adminAt, nextDue, v.Veterinarian, v.Dose, v.Notes)
		if err != nil {
			return err
		}
	}

	for _, t := range body.Treatments {
		adminAt, err := parseOptionalDate(t.AdministeredAt)
		if err != nil {
			return fmt.Errorf("invalid treatment administered_at")
		}
		nextDue, err := parseOptionalDate(t.NextDueAt)
		if err != nil {
			return fmt.Errorf("invalid treatment next_due_at")
		}
		treatmentName := t.TreatmentName
		if treatmentName == "" {
			treatmentName = t.ProductName
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO treatments (
				pet_id, product_name, active_substance, dose, administered_at,
				next_due_at, veterinarian, treatment_type, treatment_name, notes
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
		`, petID, t.ProductName, t.ActiveSubstance, t.Dose, adminAt, nextDue, t.Veterinarian, t.TreatmentType, treatmentName, t.Notes)
		if err != nil {
			return err
		}
	}

	for _, o := range body.Operations {
		opDate, err := parseOptionalDate(o.OperationDate)
		if err != nil {
			return fmt.Errorf("invalid operation_date")
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO operations (pet_id, name, operation_date, clinic, notes)
			VALUES ($1,$2,$3,$4,$5)
		`, petID, o.Name, opDate, o.Clinic, o.Notes)
		if err != nil {
			return err
		}
	}
	return nil
}

func writePetRelatedError(w http.ResponseWriter, err error) {
	if code, ok := petValidationErrorCode(err); ok {
		writeErrorCode(w, http.StatusBadRequest, code)
		return
	}
	writeInternalError(w, err)
}

func petValidationErrorCode(err error) (string, bool) {
	switch err.Error() {
	case "invalid vaccination administered_at", "invalid vaccination next_due_at":
		return apperrors.CodeInvalidVaccinationDate, true
	case "invalid treatment administered_at", "invalid treatment next_due_at":
		return apperrors.CodeInvalidTreatmentDate, true
	case "invalid operation_date":
		return apperrors.CodeInvalidOperationDate, true
	default:
		return "", false
	}
}

func parseOptionalDate(s *string) (*time.Time, error) {
	if s == nil || *s == "" {
		return nil, nil
	}
	t, err := time.Parse("2006-01-02", *s)
	if err != nil {
		return nil, err
	}
	return &t, nil
}

func parsePetID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id <= 0 {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidID)
		return 0, false
	}
	return id, true
}

func petPhotoURL(id int64) string {
	return fmt.Sprintf("/pets/%d/photo", id)
}

func detectImageExt(file io.ReadSeeker, filename, contentType string) (string, bool) {
	buf := make([]byte, 512)
	n, _ := file.Read(buf)
	_, _ = file.Seek(0, io.SeekStart)
	if ext := extFromMagic(buf[:n]); ext != "" {
		return ext, true
	}

	ext := strings.ToLower(filepath.Ext(filename))
	if ext == ".jpeg" {
		ext = ".jpg"
	}
	if allowedImageExt(ext) {
		return ext, true
	}

	ct := strings.ToLower(strings.TrimSpace(strings.Split(contentType, ";")[0]))
	switch ct {
	case "image/jpeg", "image/jpg":
		return ".jpg", true
	case "image/png":
		return ".png", true
	case "image/webp":
		return ".webp", true
	case "image/gif":
		return ".gif", true
	case "image/heic", "image/heif":
		return ".heic", true
	}
	return "", false
}

func extFromMagic(b []byte) string {
	if len(b) >= 3 && b[0] == 0xff && b[1] == 0xd8 && b[2] == 0xff {
		return ".jpg"
	}
	if len(b) >= 8 && string(b[:8]) == "\x89PNG\r\n\x1a\n" {
		return ".png"
	}
	if len(b) >= 6 && (string(b[:6]) == "GIF87a" || string(b[:6]) == "GIF89a") {
		return ".gif"
	}
	if len(b) >= 12 && string(b[:4]) == "RIFF" && string(b[8:12]) == "WEBP" {
		return ".webp"
	}
	if len(b) >= 12 && string(b[4:8]) == "ftyp" {
		brand := strings.ToLower(string(b[8:12]))
		switch brand {
		case "heic", "heif", "mif1", "msf1":
			return ".heic"
		}
	}
	return ""
}

func allowedImageExt(ext string) bool {
	switch ext {
	case ".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif":
		return true
	default:
		return false
	}
}

func sanitizeFilename(name string) string {
	name = strings.TrimSpace(name)
	if name == "" {
		return "pet"
	}
	var b strings.Builder
	for _, r := range name {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '-' || r == '_' {
			b.WriteRune(r)
		} else if r == ' ' {
			b.WriteRune('-')
		}
	}
	out := b.String()
	if out == "" {
		return "pet"
	}
	return out
}
