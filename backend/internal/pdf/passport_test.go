package pdf

import (
	"os"
	"path/filepath"
	"testing"
	"time"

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
}
