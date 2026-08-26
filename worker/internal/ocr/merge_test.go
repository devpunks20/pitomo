package ocr

import (
	"testing"
)

func TestClampRecognitionPasses(t *testing.T) {
	tests := []struct {
		in, want int
	}{
		{0, defaultRecognitionPasses},
		{-3, defaultRecognitionPasses},
		{1, 1},
		{2, 2},
		{8, 8},
		{9, maxRecognitionPasses},
	}
	for _, tc := range tests {
		if got := ClampRecognitionPasses(tc.in); got != tc.want {
			t.Errorf("ClampRecognitionPasses(%d) = %d, want %d", tc.in, got, tc.want)
		}
	}
}

func TestMergeExtractionResultsMajority(t *testing.T) {
	a := &ExtractionResult{
		PetHints:     map[string]string{"name": "Rex", "breed": "Lab"},
		Vaccinations: []map[string]string{{"vaccine_name": "Rabies", "administered_at": "2024-01-01"}},
		RawNotes:     "note-a",
	}
	b := &ExtractionResult{
		PetHints:     map[string]string{"name": "Rex", "breed": "Labrador"},
		Vaccinations: []map[string]string{{"vaccine_name": "Rabies", "administered_at": "2024-01-01"}},
		RawNotes:     "note-b",
	}
	c := &ExtractionResult{
		PetHints: map[string]string{"name": "Max", "breed": "Lab"},
		RawNotes: "note-a",
	}

	merged := MergeExtractionResults([]*ExtractionResult{a, b, c})
	if merged.PetHints["name"] != "Rex" {
		t.Fatalf("name majority = %q", merged.PetHints["name"])
	}
	if merged.PetHints["breed"] != "Lab" {
		t.Fatalf("breed majority = %q", merged.PetHints["breed"])
	}
	if len(merged.Vaccinations) != 1 {
		t.Fatalf("vaccinations = %d", len(merged.Vaccinations))
	}
	if merged.RawNotes != "note-a\nnote-b" {
		t.Fatalf("raw_notes = %q", merged.RawNotes)
	}
}

func TestMergeExtractionResultsTieLongest(t *testing.T) {
	a := &ExtractionResult{PetHints: map[string]string{"breed": "Lab"}}
	b := &ExtractionResult{PetHints: map[string]string{"breed": "Labrador Retriever"}}
	merged := MergeExtractionResults([]*ExtractionResult{a, b})
	if merged.PetHints["breed"] != "Labrador Retriever" {
		t.Fatalf("tie-break longest = %q", merged.PetHints["breed"])
	}
}

func TestMergeExtractionResultsPreferNonEmpty(t *testing.T) {
	a := &ExtractionResult{PetHints: map[string]string{"name": "", "microchip": "123"}}
	b := &ExtractionResult{PetHints: map[string]string{"name": "Bella"}}
	merged := MergeExtractionResults([]*ExtractionResult{a, b})
	if merged.PetHints["name"] != "Bella" {
		t.Fatalf("name = %q", merged.PetHints["name"])
	}
	if merged.PetHints["microchip"] != "123" {
		t.Fatalf("microchip = %q", merged.PetHints["microchip"])
	}
}
