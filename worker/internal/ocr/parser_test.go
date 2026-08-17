package ocr

import "testing"

func TestParsePrintedPassportFields(t *testing.T) {
	text := `Name: Rex
Species: Dog
Breed: Labrador
Microchip: 123456789012345
Sex: M
01.01.2024 Rabies Nobivac
Batch: LOT12345`

	result := ParsePrintedPassport(text)
	if result.PetHints["name"] != "Rex" {
		t.Fatalf("name = %q", result.PetHints["name"])
	}
	if result.PetHints["species"] != "Dog" {
		t.Fatalf("species = %q", result.PetHints["species"])
	}
	if result.PetHints["microchip"] != "123456789012345" {
		t.Fatalf("microchip = %q", result.PetHints["microchip"])
	}
	if len(result.Vaccinations) != 1 {
		t.Fatalf("vaccinations = %+v", result.Vaccinations)
	}
	if result.Vaccinations[0]["vaccine_name"] == "" {
		t.Fatalf("missing vaccine_name: %+v", result.Vaccinations[0])
	}
}

func TestParsePrintedPassportBareChip(t *testing.T) {
	text := "Pet passport 123456789012345 for travel"
	result := ParsePrintedPassport(text)
	if result.PetHints["microchip"] != "123456789012345" {
		t.Fatalf("microchip = %q", result.PetHints["microchip"])
	}
}

func TestParsePrintedPassportEmpty(t *testing.T) {
	result := ParsePrintedPassport("")
	if result.RawNotes != "no OCR text" {
		t.Fatalf("raw_notes = %q", result.RawNotes)
	}
}
