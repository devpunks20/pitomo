package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/go-rshok/pitomo/backend/internal/middleware"
	"github.com/go-rshok/pitomo/backend/internal/models"
)

type PetsHandler struct {
	pool *pgxpool.Pool
}

func NewPetsHandler(pool *pgxpool.Pool) *PetsHandler {
	return &PetsHandler{pool: pool}
}

func (h *PetsHandler) List(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	rows, err := h.pool.Query(r.Context(), `
		SELECT id, user_id, name, species, breed, birth_date, microchip, notes, created_at, updated_at
		FROM pets WHERE user_id = $1 ORDER BY id DESC
	`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	pets := make([]models.Pet, 0)
	for rows.Next() {
		var p models.Pet
		if err := rows.Scan(&p.ID, &p.UserID, &p.Name, &p.Species, &p.Breed, &p.BirthDate, &p.Microchip, &p.Notes, &p.CreatedAt, &p.UpdatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
		pets = append(pets, p)
	}
	writeJSON(w, http.StatusOK, pets)
}

type createPetRequest struct {
	Name      string `json:"name"`
	Species   string `json:"species"`
	Breed     string `json:"breed"`
	Microchip string `json:"microchip"`
	Notes     string `json:"notes"`
}

func (h *PetsHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	var body createPetRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	if body.Name == "" {
		writeError(w, http.StatusBadRequest, "name required")
		return
	}
	var p models.Pet
	err := h.pool.QueryRow(r.Context(), `
		INSERT INTO pets (user_id, name, species, breed, microchip, notes)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id, user_id, name, species, breed, birth_date, microchip, notes, created_at, updated_at
	`, userID, body.Name, body.Species, body.Breed, body.Microchip, body.Notes).Scan(
		&p.ID, &p.UserID, &p.Name, &p.Species, &p.Breed, &p.BirthDate, &p.Microchip, &p.Notes, &p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, p)
}

func (h *PetsHandler) Get(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	var p models.Pet
	err := h.pool.QueryRow(r.Context(), `
		SELECT id, user_id, name, species, breed, birth_date, microchip, notes, created_at, updated_at
		FROM pets WHERE id = $1 AND user_id = $2
	`, id, userID).Scan(&p.ID, &p.UserID, &p.Name, &p.Species, &p.Breed, &p.BirthDate, &p.Microchip, &p.Notes, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		writeError(w, http.StatusNotFound, "pet not found")
		return
	}
	writeJSON(w, http.StatusOK, p)
}

func (h *PetsHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	var body createPetRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid body")
		return
	}
	var p models.Pet
	err := h.pool.QueryRow(r.Context(), `
		UPDATE pets SET name = $3, species = $4, breed = $5, microchip = $6, notes = $7, updated_at = NOW()
		WHERE id = $1 AND user_id = $2
		RETURNING id, user_id, name, species, breed, birth_date, microchip, notes, created_at, updated_at
	`, id, userID, body.Name, body.Species, body.Breed, body.Microchip, body.Notes).Scan(
		&p.ID, &p.UserID, &p.Name, &p.Species, &p.Breed, &p.BirthDate, &p.Microchip, &p.Notes, &p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		writeError(w, http.StatusNotFound, "pet not found")
		return
	}
	writeJSON(w, http.StatusOK, p)
}

func (h *PetsHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	res, err := h.pool.Exec(r.Context(), `DELETE FROM pets WHERE id = $1 AND user_id = $2`, id, userID)
	if err != nil || res.RowsAffected() == 0 {
		writeError(w, http.StatusNotFound, "pet not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
