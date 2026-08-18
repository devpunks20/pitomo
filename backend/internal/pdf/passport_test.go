package pdf

import (
	"bytes"
	"compress/zlib"
	"io"
	"os"
	"path/filepath"
	"testing"
	"time"
	"unicode/utf16"

	"github.com/go-rshok/pitomo/backend/internal/models"
)

func TestGeneratePassport(t *testing.T) {
	t.Parallel()

	logo := filepath.Join("..", "..", "assets", "logo.png")
	if _, err := os.Stat(logo); err == nil {
		SetLogoPath(logo)
	}

	birth := time.Date(2021, 5, 10, 0, 0, 0, 0, time.UTC)
	admin := time.Date(2025, 1, 15, 0, 0, 0, 0, time.UTC)
	next := time.Date(2026, 1, 15, 0, 0, 0, 0, time.UTC)
	weight := 4.5

	owner := &models.User{
		FirstName: "Alice",
		LastName:  "Owner",
		Username:  "alice",
		TgID:      "123",
		Email:     "alice@example.com",
		Locale:    "en",
	}
	pet := &models.Pet{
		Name:           "Barsik",
		Species:        "cat",
		Breed:          "mixed",
		BirthDate:      &birth,
		Microchip:      "982000123456789",
		Sex:            "M",
		Color:          "ginger",
		WeightKg:       &weight,
		PassportNumber: "PP-001",
		Sterilized:     true,
		Vaccinations: []models.Vaccination{{
			VaccineName:    "Rabies",
			ProductName:    "Nobivac",
			BatchNumber:    "B123",
			AdministeredAt: &admin,
			NextDueAt:      &next,
			Veterinarian:   "Dr. Smith",
			Dose:           "1 ml",
		}},
		Treatments: []models.Treatment{{
			ProductName:    "Bravecto",
			TreatmentType:  "ecto",
			AdministeredAt: &admin,
			NextDueAt:      &next,
		}},
	}

	data, err := GeneratePassport(owner, pet)
	if err != nil {
		t.Fatalf("GeneratePassport: %v", err)
	}
	if len(data) < 1000 {
		t.Fatalf("pdf too small: %d bytes", len(data))
	}
	if data[0] != '%' || data[1] != 'P' || data[2] != 'D' || data[3] != 'F' {
		t.Fatalf("invalid pdf header")
	}
	if !bytes.Contains(data, []byte("utf8dejavu")) {
		t.Fatal("expected embedded DejaVu font")
	}
}

func TestGeneratePassportRussian(t *testing.T) {
	t.Parallel()

	birth := time.Date(2025, 6, 12, 0, 0, 0, 0, time.UTC)
	weight := 34.0
	owner := &models.User{
		FirstName: "Danil",
		LastName:  "⌐■-■",
		Username:  "go_rshok",
		Locale:    "ru",
	}
	pet := &models.Pet{
		Name:       "Сэмми",
		Species:    "Собака",
		Breed:      "Лабрадор",
		Sex:        "Самец",
		Color:      "Черный",
		BirthDate:  &birth,
		WeightKg:   &weight,
		Sterilized: false,
	}

	data, err := GeneratePassport(owner, pet)
	if err != nil {
		t.Fatalf("GeneratePassport: %v", err)
	}
	if !bytes.Contains(data, []byte("utf8dejavu")) {
		t.Fatal("expected embedded DejaVu font")
	}
	if !pdfContainsUTF16(data, "Ветеринарный паспорт") {
		t.Fatal("expected Russian title in UTF-16")
	}
	if !pdfContainsUTF16(data, "Сэмми") {
		t.Fatal("expected pet name in UTF-16")
	}
	if !pdfContainsUTF16(data, "Кличка") {
		t.Fatal("expected Russian field label")
	}
	if pdfContainsUTF16(data, "Veterinary Passport") {
		t.Fatal("English title should not appear for ru locale")
	}
}

func TestLocalizeFollowsLocale(t *testing.T) {
	t.Parallel()
	if got := localizeSpecies("ru", "Dog"); got != "Собака" {
		t.Fatalf("species ru: %q", got)
	}
	if got := localizeSpecies("en", "Собака"); got != "Dog" {
		t.Fatalf("species en: %q", got)
	}
	if got := localizeSex("ru", "M"); got != "Самец" {
		t.Fatalf("sex ru: %q", got)
	}
	if got := yesNo("ru", false); got != "Нет" {
		t.Fatalf("yesNo ru: %q", got)
	}
}

func TestTruncateRunes(t *testing.T) {
	t.Parallel()
	got := truncate("Лабрадор-ретривер", 8)
	if got != "Лабрадо…" {
		t.Fatalf("truncate = %q", got)
	}
}

func pdfContainsUTF16(data []byte, s string) bool {
	needle := utf16BE(s)
	if bytes.Contains(data, needle) {
		return true
	}
	for _, stream := range flateStreams(data) {
		if bytes.Contains(stream, needle) {
			return true
		}
	}
	return false
}

func flateStreams(data []byte) [][]byte {
	var out [][]byte
	marker := []byte("stream")
	end := []byte("endstream")
	start := 0
	for {
		i := bytes.Index(data[start:], marker)
		if i < 0 {
			break
		}
		i += start + len(marker)
		if i < len(data) && data[i] == '\r' {
			i++
		}
		if i < len(data) && data[i] == '\n' {
			i++
		}
		j := bytes.Index(data[i:], end)
		if j < 0 {
			break
		}
		raw := data[i : i+j]
		start = i + j + len(end)
		zr, err := zlib.NewReader(bytes.NewReader(bytes.TrimSpace(raw)))
		if err != nil {
			continue
		}
		decoded, err := io.ReadAll(zr)
		_ = zr.Close()
		if err == nil && len(decoded) > 0 {
			out = append(out, decoded)
		}
	}
	return out
}

func utf16BE(s string) []byte {
	u := utf16.Encode([]rune(s))
	out := make([]byte, 0, len(u)*2)
	for _, r := range u {
		out = append(out, byte(r>>8), byte(r))
	}
	return out
}

func TestFormatAgeRussian(t *testing.T) {
	t.Parallel()
	if got := formatAgeYears("ru", 1); got != "1 год" {
		t.Fatalf("1: %q", got)
	}
	if got := formatAgeYears("ru", 2); got != "2 года" {
		t.Fatalf("2: %q", got)
	}
	if got := formatAgeYears("ru", 5); got != "5 лет" {
		t.Fatalf("5: %q", got)
	}
}
