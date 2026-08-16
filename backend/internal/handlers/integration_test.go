package handlers_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/go-rshok/pitomo/backend/internal/auth"
	"github.com/go-rshok/pitomo/backend/internal/config"
	"github.com/go-rshok/pitomo/backend/internal/db"
	"github.com/go-rshok/pitomo/backend/internal/handlers"
	appmw "github.com/go-rshok/pitomo/backend/internal/middleware"
	"github.com/go-rshok/pitomo/backend/internal/models"
)

type testEnv struct {
	pool      *pgxpool.Pool
	authSvc   *auth.Service
	cfg       *config.Config
	uploadDir string
	token     string
	userID    int64
}

func testDatabaseURL(t *testing.T) string {
	t.Helper()
	if u := os.Getenv("TEST_DATABASE_URL"); u != "" {
		return u
	}
	return "postgres://pitomo:x3U7CEz3yF0rf0mQhLLXG2Au@localhost:5436/pitomo?sslmode=disable"
}

func setupTestEnv(t *testing.T) *testEnv {
	t.Helper()
	ctx := context.Background()
	dbURL := testDatabaseURL(t)

	pool, err := db.Connect(ctx, dbURL)
	if err != nil {
		t.Skipf("postgres unavailable: %v", err)
	}

	migrationsDir := filepath.Join("..", "..", "migrations")
	if err := db.Migrate(ctx, dbURL, migrationsDir); err != nil {
		pool.Close()
		t.Fatalf("migrate: %v", err)
	}

	uploadDir := t.TempDir()
	cfg := &config.Config{
		JWTSecret:           "test-secret",
		JWTAccessTTLMinutes: 60,
		JWTRefreshTTLHours:  24,
		UploadDir:           uploadDir,
		MaxUploadMB:           8,
	}
	authSvc := auth.NewService(pool, cfg)

	tgID := fmt.Sprintf("test-%d", time.Now().UnixNano())
	var userID int64
	err = pool.QueryRow(ctx, `
		INSERT INTO users (tg_id, username, first_name, last_name)
		VALUES ($1, 'olduser', 'Test', 'User')
		RETURNING id
	`, tgID).Scan(&userID)
	if err != nil {
		pool.Close()
		t.Fatalf("insert user: %v", err)
	}

	pair, err := authSvc.Tokens().Issue(ctx, pool, userID, "test", "")
	if err != nil {
		pool.Close()
		t.Fatalf("issue token: %v", err)
	}

	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, userID)
		pool.Close()
	})

	return &testEnv{
		pool:      pool,
		authSvc:   authSvc,
		cfg:       cfg,
		uploadDir: uploadDir,
		token:     pair.AccessToken,
		userID:    userID,
	}
}

func (e *testEnv) router() http.Handler {
	authH := handlers.NewAuthHandler(e.authSvc, e.cfg)
	petsH := handlers.NewPetsHandler(e.pool, e.cfg, e.authSvc)

	r := chi.NewRouter()
	r.Group(func(pr chi.Router) {
		pr.Use(appmw.JWT(e.authSvc.Tokens()))
		pr.Get("/me", authH.Me)
		pr.Put("/me", authH.UpdateMe)
		pr.Route("/pets", func(p chi.Router) {
			p.Get("/", petsH.List)
			p.Post("/", petsH.Create)
			p.Get("/{id}", petsH.Get)
			p.Put("/{id}", petsH.Update)
			p.Delete("/{id}", petsH.Delete)
			p.Post("/{id}/photo", petsH.UploadPhoto)
			p.Get("/{id}/photo", petsH.GetPhoto)
			p.Get("/{id}/passport.pdf", petsH.ExportPassportPDF)
		})
	})
	return r
}

func (e *testEnv) do(t *testing.T, method, path string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var reader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			t.Fatalf("marshal: %v", err)
		}
		reader = bytes.NewReader(b)
	}
	req := httptest.NewRequest(method, path, reader)
	req.Header.Set("Authorization", "Bearer "+e.token)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	rec := httptest.NewRecorder()
	e.router().ServeHTTP(rec, req)
	return rec
}

func TestProfileEndpoints(t *testing.T) {
	env := setupTestEnv(t)

	rec := env.do(t, http.MethodGet, "/me", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /me = %d: %s", rec.Code, rec.Body.String())
	}

	birth := "1990-06-01"
	rec = env.do(t, http.MethodPut, "/me", map[string]any{
		"first_name": "Updated",
		"last_name":  "Person",
		"email":      "test@pitomo.dev",
		"birth_date": birth,
		"locale":     "en",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("PUT /me = %d: %s", rec.Code, rec.Body.String())
	}

	var user models.User
	if err := json.Unmarshal(rec.Body.Bytes(), &user); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if user.FirstName != "Updated" || user.Email != "test@pitomo.dev" || user.Locale != "en" {
		t.Fatalf("unexpected user: %+v", user)
	}
	if user.BirthDate == nil || user.BirthDate.Format("2006-01-02") != birth {
		t.Fatalf("birth_date = %v", user.BirthDate)
	}
}

func TestPetsCRUDAndPassport(t *testing.T) {
	env := setupTestEnv(t)

	createBody := map[string]any{
		"name":    "Murzik",
		"species": "cat",
		"breed":   "siberian",
		"birth_date": "2022-04-01",
		"microchip": "982000111222333",
		"sex": "M",
		"sterilized": true,
		"vaccinations": []map[string]string{
			{
				"vaccine_name":    "Rabies",
				"product_name":    "Nobivac",
				"batch_number":    "ABC",
				"administered_at": "2024-01-10",
				"next_due_at":     "2025-01-10",
				"veterinarian":    "Dr. A",
				"dose":            "1ml",
			},
		},
		"treatments": []map[string]string{
			{
				"product_name":    "Milbemax",
				"treatment_type":  "deworming",
				"administered_at": "2024-06-01",
				"next_due_at":     "2024-12-01",
			},
		},
		"operations": []map[string]string{
			{
				"name":           "Neuter",
				"operation_date": "2023-01-01",
				"clinic":         "Vet Clinic",
			},
		},
	}

	rec := env.do(t, http.MethodPost, "/pets", createBody)
	if rec.Code != http.StatusCreated {
		t.Fatalf("POST /pets = %d: %s", rec.Code, rec.Body.String())
	}

	var pet models.Pet
	if err := json.Unmarshal(rec.Body.Bytes(), &pet); err != nil {
		t.Fatalf("decode pet: %v", err)
	}
	if pet.Name != "Murzik" || len(pet.Vaccinations) != 1 || len(pet.Treatments) != 1 || len(pet.Operations) != 1 {
		t.Fatalf("unexpected pet: %+v", pet)
	}
	if pet.AgeYears == nil {
		t.Fatal("expected computed age")
	}

	rec = env.do(t, http.MethodGet, "/pets", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /pets = %d", rec.Code)
	}
	var list []models.PetSummary
	if err := json.Unmarshal(rec.Body.Bytes(), &list); err != nil || len(list) != 1 {
		t.Fatalf("list pets: %v body=%s", err, rec.Body.String())
	}

	rec = env.do(t, http.MethodGet, fmt.Sprintf("/pets/%d", pet.ID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /pets/id = %d", rec.Code)
	}

	updateBody := createBody
	updateBody["name"] = "Murzik II"
	updateBody["vaccinations"] = []map[string]string{
		{
			"vaccine_name":    "FCV",
			"administered_at": "2025-02-01",
		},
	}
	rec = env.do(t, http.MethodPut, fmt.Sprintf("/pets/%d", pet.ID), updateBody)
	if rec.Code != http.StatusOK {
		t.Fatalf("PUT /pets/id = %d: %s", rec.Code, rec.Body.String())
	}
	var updated models.Pet
	if err := json.Unmarshal(rec.Body.Bytes(), &updated); err != nil {
		t.Fatalf("decode updated: %v", err)
	}
	if updated.Name != "Murzik II" || len(updated.Vaccinations) != 1 || updated.Vaccinations[0].VaccineName != "FCV" {
		t.Fatalf("update failed: %+v", updated)
	}

	rec = uploadPetPhoto(t, env, pet.ID)
	if rec.Code != http.StatusOK {
		t.Fatalf("POST photo = %d: %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodGet, fmt.Sprintf("/pets/%d/photo", pet.ID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET photo = %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "image/") && ct != "application/octet-stream" {
		t.Fatalf("unexpected content type: %s", ct)
	}

	rec = env.do(t, http.MethodGet, fmt.Sprintf("/pets/%d/passport.pdf", pet.ID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET passport.pdf = %d: %s", rec.Code, rec.Body.String())
	}
	if rec.Header().Get("Content-Type") != "application/pdf" {
		t.Fatalf("expected pdf content type")
	}
	if len(rec.Body.Bytes()) < 500 {
		t.Fatalf("pdf too small")
	}

	rec = env.do(t, http.MethodDelete, fmt.Sprintf("/pets/%d", pet.ID), nil)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("DELETE /pets/id = %d", rec.Code)
	}
}

func uploadPetPhoto(t *testing.T, env *testEnv, petID int64) *httptest.ResponseRecorder {
	t.Helper()
	body := &bytes.Buffer{}
	w := multipart.NewWriter(body)
	part, err := w.CreateFormFile("photo", "test.png")
	if err != nil {
		t.Fatalf("form file: %v", err)
	}
	// minimal PNG header
	png := []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0}
	if _, err := part.Write(png); err != nil {
		t.Fatalf("write png: %v", err)
	}
	_ = w.Close()

	req := httptest.NewRequest(http.MethodPost, fmt.Sprintf("/pets/%d/photo", petID), body)
	req.Header.Set("Authorization", "Bearer "+env.token)
	req.Header.Set("Content-Type", w.FormDataContentType())
	rec := httptest.NewRecorder()
	env.router().ServeHTTP(rec, req)
	return rec
}

func TestConfirmFromTelegramUpdatesUsername(t *testing.T) {
	env := setupTestEnv(t)
	ctx := context.Background()

	tokenResp, err := env.authSvc.StartLogin(ctx)
	if err != nil {
		t.Fatalf("start login: %v", err)
	}

	if err := env.authSvc.ConfirmFromTelegram(ctx, tokenResp.Token, "999001", "Tg", "User", "new_username", ""); err != nil {
		t.Fatalf("confirm: %v", err)
	}

	var username string
	err = env.pool.QueryRow(ctx, `SELECT username FROM users WHERE tg_id = '999001'`).Scan(&username)
	if err != nil {
		t.Fatalf("query user: %v", err)
	}
	if username != "new_username" {
		t.Fatalf("username = %q", username)
	}

	_, _ = env.pool.Exec(ctx, `DELETE FROM users WHERE tg_id = '999001'`)
}
