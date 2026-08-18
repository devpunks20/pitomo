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
	"github.com/go-rshok/pitomo/backend/internal/reminders"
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
	var migErr error
	for i := 0; i < 8; i++ {
		migErr = db.Migrate(ctx, dbURL, migrationsDir)
		if migErr == nil {
			break
		}
		msg := migErr.Error()
		if strings.Contains(msg, "23505") || strings.Contains(msg, "already exists") {
			time.Sleep(time.Duration(40*(i+1)) * time.Millisecond)
			continue
		}
		break
	}
	if migErr != nil {
		pool.Close()
		t.Fatalf("migrate: %v", migErr)
	}

	uploadDir := t.TempDir()
	cfg := &config.Config{
		JWTSecret:           "test-secret",
		JWTAccessTTLMinutes: 60,
		JWTRefreshTTLHours:  24,
		UploadDir:           uploadDir,
		MaxUploadMB:         8,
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
	authH := handlers.NewAuthHandler(e.authSvc, e.cfg, e.pool)
	petsH := handlers.NewPetsHandler(e.pool, e.cfg, e.authSvc)
	remindersH := handlers.NewRemindersHandler(e.pool)

	r := chi.NewRouter()
	r.Post("/tg/webhook", authH.Webhook)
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
		pr.Route("/reminders", func(rr chi.Router) {
			rr.Get("/", remindersH.List)
			rr.Post("/", remindersH.Create)
			rr.Get("/suggestions", remindersH.Suggestions)
			rr.Get("/{id}", remindersH.Get)
			rr.Put("/{id}", remindersH.Update)
			rr.Delete("/{id}", remindersH.Delete)
			rr.Post("/{id}/complete", remindersH.Complete)
		})
		pr.Route("/reminder-notifications", func(nr chi.Router) {
			nr.Get("/", remindersH.ListNotifications)
			nr.Post("/{id}/read", remindersH.MarkNotificationRead)
			nr.Delete("/{id}", remindersH.DeleteNotification)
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

func (e *testEnv) doUnauthed(t *testing.T, method, path string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, nil)
	rec := httptest.NewRecorder()
	e.router().ServeHTTP(rec, req)
	return rec
}

func numericIDFromJSON(t *testing.T, body []byte) int64 {
	t.Helper()
	var raw map[string]any
	if err := json.Unmarshal(body, &raw); err != nil {
		t.Fatalf("raw json: %v body=%s", err, body)
	}
	id, ok := raw["id"].(float64)
	if !ok {
		t.Fatalf("id missing or not a JSON number: %T %v in %s", raw["id"], raw["id"], body)
	}
	if id <= 0 || id != float64(int64(id)) {
		t.Fatalf("id must be a positive JSON integer, got %v", id)
	}
	return int64(id)
}

func requireNumericID(t *testing.T, body []byte, want int64) {
	t.Helper()
	got := numericIDFromJSON(t, body)
	if got != want {
		t.Fatalf("id = %d want %d", got, want)
	}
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

	rec = env.do(t, http.MethodPut, "/me", map[string]any{"locale": "ru"})
	if rec.Code != http.StatusOK {
		t.Fatalf("PUT /me locale = %d: %s", rec.Code, rec.Body.String())
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &user); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if user.FirstName != "Updated" || user.Email != "test@pitomo.dev" || user.Locale != "ru" {
		t.Fatalf("partial update wiped fields: %+v", user)
	}
}

func TestPetsCRUDAndPassport(t *testing.T) {
	env := setupTestEnv(t)

	createBody := map[string]any{
		"name":            "Murzik",
		"species":         "cat",
		"breed":           "siberian",
		"birth_date":      "2022-04-01",
		"microchip":       "982000111222333",
		"notes":           "indoor",
		"sex":             "M",
		"color":           "gray",
		"weight_kg":       4.25,
		"tattoo":          "T-1",
		"passport_number": "P-99",
		"sterilized":      true,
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
	createdID := numericIDFromJSON(t, rec.Body.Bytes())
	if pet.ID != createdID {
		t.Fatalf("decoded id %d != json id %d", pet.ID, createdID)
	}
	if pet.Name != "Murzik" || len(pet.Vaccinations) != 1 || len(pet.Treatments) != 1 || len(pet.Operations) != 1 {
		t.Fatalf("unexpected pet: %+v", pet)
	}
	if pet.AgeYears == nil {
		t.Fatal("expected computed age")
	}
	if pet.Color != "gray" || pet.Notes != "indoor" || pet.Tattoo != "T-1" || pet.PassportNumber != "P-99" {
		t.Fatalf("create fields dropped: %+v", pet)
	}
	if pet.WeightKg == nil || *pet.WeightKg != 4.25 {
		t.Fatalf("weight_kg = %v", pet.WeightKg)
	}

	rec = env.do(t, http.MethodGet, "/pets", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /pets = %d", rec.Code)
	}
	var list []models.PetSummary
	if err := json.Unmarshal(rec.Body.Bytes(), &list); err != nil || len(list) != 1 {
		t.Fatalf("list pets: %v body=%s", err, rec.Body.String())
	}
	if list[0].ID != pet.ID {
		t.Fatalf("list id = %d want %d", list[0].ID, pet.ID)
	}
	var listRaw []map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &listRaw); err != nil {
		t.Fatalf("list raw: %v", err)
	}
	if _, ok := listRaw[0]["id"].(float64); !ok {
		t.Fatalf("list id is not a JSON number: %T %v", listRaw[0]["id"], listRaw[0]["id"])
	}

	rec = env.do(t, http.MethodGet, fmt.Sprintf("/pets/%d", pet.ID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /pets/id = %d", rec.Code)
	}
	requireNumericID(t, rec.Body.Bytes(), pet.ID)

	updateBody := createBody
	updateBody["name"] = "Murzik II"
	updateBody["notes"] = "updated notes"
	updateBody["color"] = "black"
	updateBody["weight_kg"] = 5.5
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
	requireNumericID(t, rec.Body.Bytes(), pet.ID)
	if updated.Name != "Murzik II" || len(updated.Vaccinations) != 1 || updated.Vaccinations[0].VaccineName != "FCV" {
		t.Fatalf("update failed: %+v", updated)
	}
	if updated.Notes != "updated notes" || updated.Color != "black" || updated.Microchip != "982000111222333" {
		t.Fatalf("update dropped fields: %+v", updated)
	}
	if updated.WeightKg == nil || *updated.WeightKg != 5.5 {
		t.Fatalf("updated weight_kg = %v", updated.WeightKg)
	}
	if !updated.Sterilized || updated.Sex != "M" || updated.Tattoo != "T-1" {
		t.Fatalf("update lost identity fields: %+v", updated)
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
	png := []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0}
	return uploadPetPhotoBytes(t, env, petID, "test.png", png)
}

func uploadPetPhotoBytes(t *testing.T, env *testEnv, petID int64, filename string, data []byte) *httptest.ResponseRecorder {
	t.Helper()
	body := &bytes.Buffer{}
	w := multipart.NewWriter(body)
	part, err := w.CreateFormFile("photo", filename)
	if err != nil {
		t.Fatalf("form file: %v", err)
	}
	if _, err := part.Write(data); err != nil {
		t.Fatalf("write photo: %v", err)
	}
	_ = w.Close()

	req := httptest.NewRequest(http.MethodPost, fmt.Sprintf("/pets/%d/photo", petID), body)
	req.Header.Set("Authorization", "Bearer "+env.token)
	req.Header.Set("Content-Type", w.FormDataContentType())
	rec := httptest.NewRecorder()
	env.router().ServeHTTP(rec, req)
	return rec
}

func TestPetsInvalidURLID(t *testing.T) {
	env := setupTestEnv(t)
	body := map[string]any{"name": "X"}

	for _, path := range []string{"/pets/undefined", "/pets/abc", "/pets/0", "/pets/-1"} {
		rec := env.do(t, http.MethodGet, path, nil)
		if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_ID" {
			t.Fatalf("GET %s: %d %s", path, rec.Code, rec.Body.String())
		}
		rec = env.do(t, http.MethodPut, path, body)
		if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_ID" {
			t.Fatalf("PUT %s: %d %s", path, rec.Code, rec.Body.String())
		}
		rec = env.do(t, http.MethodDelete, path, nil)
		if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_ID" {
			t.Fatalf("DELETE %s: %d %s", path, rec.Code, rec.Body.String())
		}
	}

	rec := env.do(t, http.MethodGet, "/pets/99999999", nil)
	if rec.Code != http.StatusNotFound || decodeErrorCode(t, rec) != "PET_NOT_FOUND" {
		t.Fatalf("missing pet: %d %s", rec.Code, rec.Body.String())
	}
	rec = env.do(t, http.MethodPut, "/pets/99999999", body)
	if rec.Code != http.StatusNotFound || decodeErrorCode(t, rec) != "PET_NOT_FOUND" {
		t.Fatalf("PUT missing: %d %s", rec.Code, rec.Body.String())
	}
}

func TestPetsUpdateUsesURLIDNotBody(t *testing.T) {
	env := setupTestEnv(t)
	first := createTestPet(t, env, "First", map[string]any{"notes": "keep-me", "color": "white"})
	second := createTestPet(t, env, "Second", nil)

	rec := env.do(t, http.MethodPut, fmt.Sprintf("/pets/%d", first.ID), map[string]any{
		"id":      "not-a-number",
		"name":    "First-updated",
		"notes":   "from-put",
		"color":   "black",
		"species": "cat",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("PUT with string body id = %d: %s", rec.Code, rec.Body.String())
	}
	requireNumericID(t, rec.Body.Bytes(), first.ID)
	var updated models.Pet
	if err := json.Unmarshal(rec.Body.Bytes(), &updated); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if updated.Name != "First-updated" || updated.Notes != "from-put" || updated.Color != "black" {
		t.Fatalf("fields not applied: %+v", updated)
	}

	rec = env.do(t, http.MethodPut, fmt.Sprintf("/pets/%d", first.ID), map[string]any{
		"id":   second.ID,
		"name": "Still-first",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("PUT with numeric body id = %d: %s", rec.Code, rec.Body.String())
	}
	requireNumericID(t, rec.Body.Bytes(), first.ID)

	rec = env.do(t, http.MethodGet, fmt.Sprintf("/pets/%d", second.ID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET second = %d", rec.Code)
	}
	requireNumericID(t, rec.Body.Bytes(), second.ID)
	var stillSecond models.Pet
	_ = json.Unmarshal(rec.Body.Bytes(), &stillSecond)
	if stillSecond.Name != "Second" {
		t.Fatalf("body id must not retarget update: %+v", stillSecond)
	}
}

func TestPetsCreateValidation(t *testing.T) {
	env := setupTestEnv(t)

	rec := env.do(t, http.MethodPost, "/pets", map[string]any{"species": "cat"})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "NAME_REQUIRED" {
		t.Fatalf("missing name: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/pets", nil)
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_BODY" {
		t.Fatalf("empty body: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/pets", map[string]any{
		"name":       "X",
		"birth_date": "18-08-2026",
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_BIRTH_DATE" {
		t.Fatalf("bad birth_date: %d %s", rec.Code, rec.Body.String())
	}
}

func TestPetsPhotoFormatsAndAuth(t *testing.T) {
	env := setupTestEnv(t)
	pet := createTestPet(t, env, "PhotoPet", nil)

	rec := env.doUnauthed(t, http.MethodGet, fmt.Sprintf("/pets/%d/photo", pet.ID))
	if rec.Code != http.StatusUnauthorized || decodeErrorCode(t, rec) != "UNAUTHORIZED" {
		t.Fatalf("GET photo without JWT: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodGet, fmt.Sprintf("/pets/%d/photo", pet.ID), nil)
	if rec.Code != http.StatusNotFound || decodeErrorCode(t, rec) != "PHOTO_NOT_FOUND" {
		t.Fatalf("GET missing photo: %d %s", rec.Code, rec.Body.String())
	}

	formats := []struct {
		name string
		file string
		data []byte
	}{
		{"jpeg", "photo.bin", []byte{0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10}},
		{"png", "photo.bin", []byte{0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a}},
		{"gif", "photo.bin", []byte("GIF89a............")},
		{"webp", "photo.bin", []byte("RIFF\x00\x00\x00\x00WEBP")},
		{"heic", "photo.bin", append([]byte{0, 0, 0, 0}, []byte("ftypheic")...)},
	}
	for _, tc := range formats {
		rec = uploadPetPhotoBytes(t, env, pet.ID, tc.file, tc.data)
		if rec.Code != http.StatusOK {
			t.Fatalf("upload %s = %d: %s", tc.name, rec.Code, rec.Body.String())
		}
		var photo map[string]string
		if err := json.Unmarshal(rec.Body.Bytes(), &photo); err != nil {
			t.Fatalf("decode %s photo: %v", tc.name, err)
		}
		if photo["photo_url"] != fmt.Sprintf("/pets/%d/photo", pet.ID) {
			t.Fatalf("%s photo_url = %q", tc.name, photo["photo_url"])
		}
	}

	rec = env.do(t, http.MethodGet, fmt.Sprintf("/pets/%d/photo", pet.ID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET photo with JWT = %d", rec.Code)
	}

	rec = uploadPetPhotoBytes(t, env, pet.ID, "notes.txt", []byte("not-an-image"))
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "UNSUPPORTED_IMAGE_TYPE" {
		t.Fatalf("reject txt: %d %s", rec.Code, rec.Body.String())
	}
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

func createTestPet(t *testing.T, env *testEnv, name string, extra map[string]any) models.Pet {
	t.Helper()
	body := map[string]any{
		"name":    name,
		"species": "dog",
	}
	for k, v := range extra {
		body[k] = v
	}
	rec := env.do(t, http.MethodPost, "/pets", body)
	if rec.Code != http.StatusCreated {
		t.Fatalf("POST /pets = %d: %s", rec.Code, rec.Body.String())
	}
	var pet models.Pet
	if err := json.Unmarshal(rec.Body.Bytes(), &pet); err != nil {
		t.Fatalf("decode pet: %v", err)
	}
	if pet.ID <= 0 {
		t.Fatalf("create missing numeric id: %+v body=%s", pet, rec.Body.String())
	}
	requireNumericID(t, rec.Body.Bytes(), pet.ID)
	return pet
}

func decodeErrorCode(t *testing.T, rec *httptest.ResponseRecorder) string {
	t.Helper()
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode error: %v body=%s", err, rec.Body.String())
	}
	return body["code"]
}

func TestRemindersCRUDValidationCompleteList(t *testing.T) {
	env := setupTestEnv(t)
	pet := createTestPet(t, env, "Рекс", nil)
	other := createTestPet(t, env, "Мурка", map[string]any{"species": "cat"})

	rec := env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":    pet.ID,
		"type":      "vaccination",
		"title":     "   ",
		"remind_at": "2026-08-20T14:00:00+03:00",
		"once":      true,
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_REMINDER" {
		t.Fatalf("empty title: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":    pet.ID,
		"type":      "nope",
		"title":     "X",
		"remind_at": "2026-08-20T14:00:00+03:00",
		"once":      true,
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_REMINDER" {
		t.Fatalf("bad type: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":    pet.ID,
		"type":      "vaccination",
		"title":     "Вакцинация",
		"remind_at": "not-a-date",
		"once":      true,
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_REMINDER_TIME" {
		t.Fatalf("bad time: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":    pet.ID,
		"type":      "food",
		"title":     "Корм",
		"remind_at": "2026-08-20T14:00:00+03:00",
		"once":      false,
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_REMINDER_INTERVAL" {
		t.Fatalf("missing interval: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":    pet.ID,
		"all_pets":  true,
		"type":      "vet",
		"title":     "Вет",
		"remind_at": "2026-08-20T14:00:00+03:00",
		"once":      true,
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_REMINDER_PET" {
		t.Fatalf("all_pets+pet_id: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"type":      "vet",
		"title":     "Вет",
		"remind_at": "2026-08-20T14:00:00+03:00",
		"once":      true,
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_REMINDER_PET" {
		t.Fatalf("missing pet: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":              pet.ID,
		"type":                "vet",
		"title":               "Вет",
		"remind_at":           "2026-08-20T14:00:00+03:00",
		"once":                true,
		"notify_before_value": 3,
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_REMINDER" {
		t.Fatalf("notify without unit: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":              pet.ID,
		"type":                "vet",
		"title":               "Вет",
		"remind_at":           "2026-08-20T14:00:00+03:00",
		"once":                true,
		"notify_before_value": 1,
		"notify_before_unit":  "month",
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_REMINDER" {
		t.Fatalf("notify month: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":    int64(99999999),
		"type":      "vet",
		"title":     "Вет",
		"remind_at": "2026-08-20T14:00:00+03:00",
		"once":      true,
	})
	if rec.Code != http.StatusBadRequest || decodeErrorCode(t, rec) != "INVALID_REMINDER_PET" {
		t.Fatalf("foreign pet: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":              pet.ID,
		"type":                "vaccination",
		"title":               "Вакцинация",
		"notes":               "",
		"remind_at":           "2026-08-20T14:00:00+03:00",
		"once":                true,
		"interval_value":      2,
		"interval_unit":       "day",
		"notify_before_value": 3,
		"notify_before_unit":  "day",
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("POST /reminders = %d: %s", rec.Code, rec.Body.String())
	}
	var created models.Reminder
	if err := json.Unmarshal(rec.Body.Bytes(), &created); err != nil {
		t.Fatalf("decode reminder: %v", err)
	}
	if created.PetID == nil || *created.PetID != pet.ID || created.AllPets || created.PetName != "Рекс" {
		t.Fatalf("pet fields: %+v", created)
	}
	if len(created.PetNames) != 1 || created.PetNames[0] != "Рекс" {
		t.Fatalf("pet_names: %v", created.PetNames)
	}
	if created.Once != true || created.IntervalValue != nil || created.IntervalUnit != nil {
		t.Fatalf("once should ignore interval: %+v", created)
	}
	if created.RemindAtMSK != "2026-08-20T14:00:00+03:00" {
		t.Fatalf("remind_at_msk = %q", created.RemindAtMSK)
	}
	if !created.RemindAt.UTC().Equal(time.Date(2026, 8, 20, 11, 0, 0, 0, time.UTC)) {
		t.Fatalf("remind_at utc = %s", created.RemindAt)
	}
	if created.Status != "active" || created.NotifyBeforeValue == nil || *created.NotifyBeforeValue != 3 {
		t.Fatalf("unexpected created: %+v", created)
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"all_pets":       true,
		"type":           "food",
		"title":          "Корм",
		"date":           "2026-08-21",
		"time":           "09:30",
		"once":           false,
		"interval_value": 12,
		"interval_unit":  "hour",
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("POST all_pets = %d: %s", rec.Code, rec.Body.String())
	}
	var allPets models.Reminder
	if err := json.Unmarshal(rec.Body.Bytes(), &allPets); err != nil {
		t.Fatalf("decode all pets: %v", err)
	}
	if allPets.PetID != nil || !allPets.AllPets || allPets.PetName != "" {
		t.Fatalf("all pets fields: %+v", allPets)
	}
	if len(allPets.PetNames) != 2 {
		t.Fatalf("all pet_names = %v", allPets.PetNames)
	}
	if allPets.RemindAtMSK != "2026-08-21T09:30:00+03:00" {
		t.Fatalf("date+time msk = %q", allPets.RemindAtMSK)
	}
	if allPets.Once || allPets.IntervalValue == nil || *allPets.IntervalValue != 12 {
		t.Fatalf("recurring: %+v", allPets)
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":    other.ID,
		"type":      "grooming",
		"title":     "Стрижка",
		"remind_at": "2026-08-22T10:00:00",
		"date":      "2026-01-01",
		"time":      "00:00",
		"once":      true,
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("naive remind_at = %d: %s", rec.Code, rec.Body.String())
	}
	var naive models.Reminder
	_ = json.Unmarshal(rec.Body.Bytes(), &naive)
	if naive.RemindAtMSK != "2026-08-22T10:00:00+03:00" {
		t.Fatalf("remind_at should win over date+time: %q", naive.RemindAtMSK)
	}

	rec = env.do(t, http.MethodGet, "/reminders", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /reminders = %d", rec.Code)
	}
	var active []models.Reminder
	if err := json.Unmarshal(rec.Body.Bytes(), &active); err != nil || len(active) != 3 {
		t.Fatalf("active list: %v body=%s", err, rec.Body.String())
	}
	if !active[0].RemindAt.Before(active[1].RemindAt) || !active[1].RemindAt.Before(active[2].RemindAt) {
		t.Fatalf("active sort: %v %v %v", active[0].RemindAt, active[1].RemindAt, active[2].RemindAt)
	}

	rec = env.do(t, http.MethodGet, fmt.Sprintf("/reminders/%d", created.ID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET id = %d", rec.Code)
	}

	rec = env.do(t, http.MethodPut, fmt.Sprintf("/reminders/%d", created.ID), map[string]any{
		"pet_id":    pet.ID,
		"type":      "vaccination",
		"title":     "Вакцинация обновлена",
		"remind_at": "2026-08-20T15:00:00+03:00",
		"once":      true,
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("PUT = %d: %s", rec.Code, rec.Body.String())
	}
	var updated models.Reminder
	_ = json.Unmarshal(rec.Body.Bytes(), &updated)
	if updated.Title != "Вакцинация обновлена" || updated.RemindAtMSK != "2026-08-20T15:00:00+03:00" {
		t.Fatalf("update: %+v", updated)
	}

	rec = env.do(t, http.MethodPost, fmt.Sprintf("/reminders/%d/complete", created.ID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("complete = %d: %s", rec.Code, rec.Body.String())
	}
	var completed models.Reminder
	_ = json.Unmarshal(rec.Body.Bytes(), &completed)
	if completed.Status != "completed" || completed.CompletedAt == nil {
		t.Fatalf("completed: %+v", completed)
	}
	rec = env.do(t, http.MethodPost, fmt.Sprintf("/reminders/%d/complete", created.ID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("complete noop = %d", rec.Code)
	}
	var completedAgain models.Reminder
	_ = json.Unmarshal(rec.Body.Bytes(), &completedAgain)
	if completedAgain.CompletedAt == nil || !completedAgain.CompletedAt.Equal(*completed.CompletedAt) {
		t.Fatalf("complete should be idempotent: %v vs %v", completedAgain.CompletedAt, completed.CompletedAt)
	}

	rec = env.do(t, http.MethodGet, "/reminders?status=completed", nil)
	var done []models.Reminder
	if err := json.Unmarshal(rec.Body.Bytes(), &done); err != nil || len(done) != 1 || done[0].ID != created.ID {
		t.Fatalf("completed list: %v body=%s", err, rec.Body.String())
	}

	rec = env.do(t, http.MethodGet, "/reminders?status=active", nil)
	var stillActive []models.Reminder
	_ = json.Unmarshal(rec.Body.Bytes(), &stillActive)
	if len(stillActive) != 2 {
		t.Fatalf("active after complete = %d", len(stillActive))
	}

	rec = env.do(t, http.MethodGet, "/reminders?status=all", nil)
	var all []models.Reminder
	_ = json.Unmarshal(rec.Body.Bytes(), &all)
	if len(all) != 3 {
		t.Fatalf("all = %d", len(all))
	}

	rec = env.do(t, http.MethodDelete, fmt.Sprintf("/reminders/%d", allPets.ID), nil)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("DELETE = %d", rec.Code)
	}
	rec = env.do(t, http.MethodGet, fmt.Sprintf("/reminders/%d", allPets.ID), nil)
	if rec.Code != http.StatusNotFound || decodeErrorCode(t, rec) != "REMINDER_NOT_FOUND" {
		t.Fatalf("deleted get: %d %s", rec.Code, rec.Body.String())
	}
}

func TestRemindersSuggestions(t *testing.T) {
	env := setupTestEnv(t)
	pet := createTestPet(t, env, "Рекс", map[string]any{
		"vaccinations": []map[string]string{
			{"vaccine_name": "бешенство", "administered_at": "2024-01-10"},
			{"vaccine_name": "чумка", "administered_at": "2025-08-01"},
		},
		"treatments": []map[string]string{
			{"product_name": "Milbemax", "treatment_type": "deworming", "treatment_name": "Дегельминтизация", "administered_at": "2024-06-01"},
			{"product_name": "Frontline", "treatment_type": "flea", "treatment_name": "От блох", "administered_at": "2024-07-01"},
			{"product_name": "Vitamin", "treatment_type": "vitamin", "administered_at": "2024-08-01"},
		},
	})

	rec := env.do(t, http.MethodGet, "/reminders/suggestions", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET suggestions = %d: %s", rec.Code, rec.Body.String())
	}
	var items []models.ReminderSuggestion
	if err := json.Unmarshal(rec.Body.Bytes(), &items); err != nil {
		t.Fatalf("decode suggestions: %v", err)
	}
	if len(items) != 3 {
		t.Fatalf("want 3 suggestions, got %d: %+v", len(items), items)
	}
	byType := map[string]models.ReminderSuggestion{}
	for _, s := range items {
		byType[s.Type] = s
		if s.PetID != pet.ID || s.PetName != "Рекс" {
			t.Fatalf("pet on suggestion: %+v", s)
		}
	}
	if byType["vaccination"].Title != "Вакцинация: чумка" || byType["vaccination"].SourceDate != "2025-08-01" {
		t.Fatalf("vaccination suggestion: %+v", byType["vaccination"])
	}
	if byType["vaccination"].Source != "vaccination" {
		t.Fatalf("vaccination source: %+v", byType["vaccination"])
	}
	if byType["deworming"].Source != "treatment" {
		t.Fatalf("deworming: %+v", byType["deworming"])
	}
	if byType["ectoparasite"].Title != "От блох" {
		t.Fatalf("ecto: %+v", byType["ectoparasite"])
	}
	if _, ok := byType["custom"]; ok {
		t.Fatalf("vitamin should not become custom: %+v", items)
	}

	rec = env.do(t, http.MethodPost, "/reminders", map[string]any{
		"pet_id":    pet.ID,
		"type":      "vaccination",
		"title":     "Вакцинация",
		"remind_at": "2026-09-01T12:00:00+03:00",
		"once":      true,
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create reminder for skip: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodGet, "/reminders/suggestions", nil)
	items = nil
	_ = json.Unmarshal(rec.Body.Bytes(), &items)
	if len(items) != 2 {
		t.Fatalf("after active vaccination want 2, got %d: %+v", len(items), items)
	}
	for _, s := range items {
		if s.Type == "vaccination" {
			t.Fatalf("vaccination suggestion should be skipped: %+v", items)
		}
	}
}

type fakeClock struct{ now time.Time }

func (c *fakeClock) Now() time.Time { return c.now }

type sentMsg struct {
	ChatID int64
	Text   string
	Markup any
}

type fakeSender struct {
	msgs   []sentMsg
	nextID int64
}

func (f *fakeSender) SendMessage(_ context.Context, chatID int64, text, _ string, markup any) (int64, error) {
	f.nextID++
	f.msgs = append(f.msgs, sentMsg{ChatID: chatID, Text: text, Markup: markup})
	return f.nextID, nil
}

func notificationCount(t *testing.T, env *testEnv, reminderID int64) int {
	t.Helper()
	var n int
	if err := env.pool.QueryRow(context.Background(), `
		SELECT COUNT(*) FROM reminder_notifications WHERE reminder_id = $1
	`, reminderID).Scan(&n); err != nil {
		t.Fatalf("count notifications: %v", err)
	}
	return n
}

func TestReminderSchedulerDueAndRecurring(t *testing.T) {
	env := setupTestEnv(t)
	ctx := context.Background()
	chatID := time.Now().UnixNano() % 1_000_000_000_000
	_, err := env.pool.Exec(ctx, `UPDATE users SET tg_id = $2, locale = 'ru' WHERE id = $1`, env.userID, fmt.Sprintf("%d", chatID))
	if err != nil {
		t.Fatalf("set tg_id: %v", err)
	}
	pet := createTestPet(t, env, "Рекс", nil)

	now := time.Date(2026, 8, 20, 14, 0, 0, 0, time.UTC)
	var onceID int64
	err = env.pool.QueryRow(ctx, `
		INSERT INTO reminders (user_id, pet_id, type, title, remind_at, once, status)
		VALUES ($1,$2,'vaccination','Вакцинация',$3,true,'active')
		RETURNING id
	`, env.userID, pet.ID, now.Add(-time.Minute)).Scan(&onceID)
	if err != nil {
		t.Fatalf("insert once: %v", err)
	}

	sender := &fakeSender{}
	clock := &fakeClock{now: now}
	reminders.NewScheduler(env.pool, sender, "https://pitomo.example").WithClock(clock).Tick(ctx)
	if len(sender.msgs) != 1 {
		t.Fatalf("due send = %d", len(sender.msgs))
	}
	if sender.msgs[0].ChatID != chatID {
		t.Fatalf("chat_id = %d want %d", sender.msgs[0].ChatID, chatID)
	}
	if !strings.Contains(sender.msgs[0].Text, "Напоминание: Вакцинация") || !strings.Contains(sender.msgs[0].Text, "Рекс") {
		t.Fatalf("msg = %s", sender.msgs[0].Text)
	}

	var status string
	var completedAt *time.Time
	if err := env.pool.QueryRow(ctx, `SELECT status, completed_at FROM reminders WHERE id = $1`, onceID).Scan(&status, &completedAt); err != nil {
		t.Fatal(err)
	}
	if status != "completed" || completedAt == nil {
		t.Fatalf("once status=%s completed=%v", status, completedAt)
	}

	var notifID int64
	var kind string
	var readAt *time.Time
	var storedMsgID *int64
	err = env.pool.QueryRow(ctx, `
		SELECT id, kind, read_at, telegram_message_id
		FROM reminder_notifications WHERE reminder_id = $1
	`, onceID).Scan(&notifID, &kind, &readAt, &storedMsgID)
	if err != nil {
		t.Fatalf("due notification: %v", err)
	}
	if kind != "due" || readAt != nil || notifID <= 0 {
		t.Fatalf("notification kind=%s read_at=%v id=%d", kind, readAt, notifID)
	}
	if storedMsgID == nil || *storedMsgID != 1 {
		t.Fatalf("telegram_message_id = %v", storedMsgID)
	}
	markup, ok := sender.msgs[0].Markup.(*reminders.InlineKeyboardMarkup)
	if !ok || markup == nil || len(markup.InlineKeyboard) != 1 || len(markup.InlineKeyboard[0]) != 1 {
		t.Fatalf("markup = %#v", sender.msgs[0].Markup)
	}
	btn := markup.InlineKeyboard[0][0]
	if btn.Text != "Прочитать" {
		t.Fatalf("button text = %q", btn.Text)
	}
	if btn.CallbackData != reminders.FormatReadCallback(notifID) {
		t.Fatalf("callback_data = %q want %q", btn.CallbackData, reminders.FormatReadCallback(notifID))
	}

	reminders.NewScheduler(env.pool, sender, "https://pitomo.example").WithClock(clock).Tick(ctx)
	if len(sender.msgs) != 1 {
		t.Fatalf("double due send: %d", len(sender.msgs))
	}
	if notificationCount(t, env, onceID) != 1 {
		t.Fatalf("duplicate due notification")
	}

	remindAt := time.Date(2026, 8, 20, 15, 0, 0, 0, time.UTC)
	var recID int64
	err = env.pool.QueryRow(ctx, `
		INSERT INTO reminders (
			user_id, pet_id, type, title, remind_at, once,
			interval_value, interval_unit, notify_before_value, notify_before_unit, status
		) VALUES ($1,$2,'food','Корм',$3,false,1,'hour',2,'hour','active')
		RETURNING id
	`, env.userID, pet.ID, remindAt).Scan(&recID)
	if err != nil {
		t.Fatalf("insert recurring: %v", err)
	}

	clock.now = remindAt.Add(-time.Hour)
	sender.msgs = nil
	sched := reminders.NewScheduler(env.pool, sender, "https://pitomo.example").WithClock(clock)
	sched.Tick(ctx)
	if len(sender.msgs) != 1 || !strings.Contains(sender.msgs[0].Text, "Скоро:") {
		t.Fatalf("lead: %+v", sender.msgs)
	}
	if sender.msgs[0].Markup != nil {
		t.Fatalf("lead must not have read button: %#v", sender.msgs[0].Markup)
	}
	if notificationCount(t, env, recID) != 0 {
		t.Fatalf("lead created a readable notification")
	}

	sched.Tick(ctx)
	if len(sender.msgs) != 1 {
		t.Fatalf("lead retried: %d", len(sender.msgs))
	}

	clock.now = remindAt.Add(time.Minute)
	sched.Tick(ctx)
	if len(sender.msgs) != 2 {
		t.Fatalf("due after lead = %d", len(sender.msgs))
	}
	if notificationCount(t, env, recID) != 1 {
		t.Fatalf("recurring due notification count")
	}
	dueMarkup, ok := sender.msgs[1].Markup.(*reminders.InlineKeyboardMarkup)
	if !ok || dueMarkup == nil {
		t.Fatalf("recurring due markup = %#v", sender.msgs[1].Markup)
	}

	var next time.Time
	var leadAfter *time.Time
	if err := env.pool.QueryRow(ctx, `SELECT status, remind_at, lead_sent_for FROM reminders WHERE id = $1`, recID).Scan(&status, &next, &leadAfter); err != nil {
		t.Fatal(err)
	}
	if status != "active" {
		t.Fatalf("recurring status=%s", status)
	}
	if !next.After(remindAt) {
		t.Fatalf("remind_at not advanced: %s", next)
	}
	if leadAfter != nil {
		t.Fatalf("lead marker should reset, got %v", leadAfter)
	}

	clock.now = next.Add(time.Minute)
	sched.Tick(ctx)
	if notificationCount(t, env, recID) != 2 {
		t.Fatalf("second due should create another unread notification, got %d", notificationCount(t, env, recID))
	}
}

func TestReminderNotificationsReadAPI(t *testing.T) {
	env := setupTestEnv(t)
	ctx := context.Background()
	pet := createTestPet(t, env, "Рекс", nil)

	var reminderID, notifID int64
	err := env.pool.QueryRow(ctx, `
		INSERT INTO reminders (user_id, pet_id, type, title, remind_at, once, status)
		VALUES ($1,$2,'vet','Осмотр',NOW(),true,'completed')
		RETURNING id
	`, env.userID, pet.ID).Scan(&reminderID)
	if err != nil {
		t.Fatalf("insert reminder: %v", err)
	}
	err = env.pool.QueryRow(ctx, `
		INSERT INTO reminder_notifications (user_id, reminder_id, kind, title, body, pet_id, all_pets)
		VALUES ($1,$2,'due','Осмотр','', $3, false)
		RETURNING id
	`, env.userID, reminderID, pet.ID).Scan(&notifID)
	if err != nil {
		t.Fatalf("insert notification: %v", err)
	}

	rec := env.do(t, http.MethodGet, "/reminder-notifications", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET unread = %d %s", rec.Code, rec.Body.String())
	}
	var unread []models.ReminderNotification
	if err := json.Unmarshal(rec.Body.Bytes(), &unread); err != nil || len(unread) != 1 {
		t.Fatalf("unread: %v body=%s", err, rec.Body.String())
	}
	if unread[0].ID != notifID || unread[0].ReadAt != nil || unread[0].Kind != "due" || unread[0].PetName != "Рекс" {
		t.Fatalf("unread item: %+v", unread[0])
	}

	rec = env.do(t, http.MethodPost, fmt.Sprintf("/reminder-notifications/%d/read", notifID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("POST read = %d %s", rec.Code, rec.Body.String())
	}
	var marked models.ReminderNotification
	if err := json.Unmarshal(rec.Body.Bytes(), &marked); err != nil || marked.ReadAt == nil {
		t.Fatalf("marked: %v body=%s", err, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, fmt.Sprintf("/reminder-notifications/%d/read", notifID), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("POST read noop = %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodGet, "/reminder-notifications?status=unread", nil)
	unread = nil
	_ = json.Unmarshal(rec.Body.Bytes(), &unread)
	if len(unread) != 0 {
		t.Fatalf("unread after read = %+v", unread)
	}

	rec = env.do(t, http.MethodGet, "/reminder-notifications?status=read", nil)
	var readItems []models.ReminderNotification
	if err := json.Unmarshal(rec.Body.Bytes(), &readItems); err != nil || len(readItems) != 1 || readItems[0].ID != notifID {
		t.Fatalf("read list: %v body=%s", err, rec.Body.String())
	}

	rec = env.do(t, http.MethodPost, "/reminder-notifications/99999999/read", nil)
	if rec.Code != http.StatusNotFound || decodeErrorCode(t, rec) != "REMINDER_NOTIFICATION_NOT_FOUND" {
		t.Fatalf("missing notification: %d %s", rec.Code, rec.Body.String())
	}

	rec = env.do(t, http.MethodDelete, fmt.Sprintf("/reminder-notifications/%d", notifID), nil)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("DELETE notification = %d %s", rec.Code, rec.Body.String())
	}
	rec = env.do(t, http.MethodGet, "/reminder-notifications?status=read", nil)
	readItems = nil
	_ = json.Unmarshal(rec.Body.Bytes(), &readItems)
	if len(readItems) != 0 {
		t.Fatalf("read list after delete = %+v", readItems)
	}
	rec = env.do(t, http.MethodDelete, fmt.Sprintf("/reminder-notifications/%d", notifID), nil)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("DELETE missing = %d %s", rec.Code, rec.Body.String())
	}
}

func (e *testEnv) postWebhook(t *testing.T, body any) *httptest.ResponseRecorder {
	t.Helper()
	raw, err := json.Marshal(body)
	if err != nil {
		t.Fatalf("marshal webhook: %v", err)
	}
	req := httptest.NewRequest(http.MethodPost, "/tg/webhook", bytes.NewReader(raw))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	e.router().ServeHTTP(rec, req)
	return rec
}

func TestTelegramCallbackMarksNotificationRead(t *testing.T) {
	env := setupTestEnv(t)
	ctx := context.Background()
	chatID := time.Now().UnixNano() % 1_000_000_000_000
	if _, err := env.pool.Exec(ctx, `UPDATE users SET tg_id = $2, locale = 'ru' WHERE id = $1`, env.userID, fmt.Sprintf("%d", chatID)); err != nil {
		t.Fatalf("set tg_id: %v", err)
	}

	var notifID int64
	err := env.pool.QueryRow(ctx, `
		INSERT INTO reminder_notifications (user_id, kind, title, telegram_chat_id, telegram_message_id)
		VALUES ($1,'due','Осмотр',$2,15)
		RETURNING id
	`, env.userID, chatID).Scan(&notifID)
	if err != nil {
		t.Fatalf("insert notification: %v", err)
	}

	payload := map[string]any{
		"callback_query": map[string]any{
			"id": "cbq-1",
			"from": map[string]any{
				"id":         chatID,
				"first_name": "Test",
			},
			"data": reminders.FormatReadCallback(notifID),
			"message": map[string]any{
				"message_id": 15,
				"chat":       map[string]any{"id": chatID},
				"text":       "🔔 Напоминание",
			},
		},
	}
	rec := env.postWebhook(t, payload)
	if rec.Code != http.StatusOK {
		t.Fatalf("callback = %d %s", rec.Code, rec.Body.String())
	}

	var readAt *time.Time
	if err := env.pool.QueryRow(ctx, `SELECT read_at FROM reminder_notifications WHERE id = $1`, notifID).Scan(&readAt); err != nil {
		t.Fatal(err)
	}
	if readAt == nil {
		t.Fatal("callback should set read_at")
	}

	rec = env.postWebhook(t, payload)
	if rec.Code != http.StatusOK {
		t.Fatalf("second callback = %d", rec.Code)
	}

	rec = env.postWebhook(t, map[string]any{
		"callback_query": map[string]any{
			"id":   "cbq-missing",
			"from": map[string]any{"id": chatID, "first_name": "Test"},
			"data": "rn:99999999",
		},
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("missing callback = %d", rec.Code)
	}
}
