package ocr

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPaddleOCRHybridPrintedOnly(t *testing.T) {
	ocrServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/ocr" || r.Method != http.MethodPost {
			http.NotFound(w, r)
			return
		}
		_ = json.NewEncoder(w).Encode(PaddleOCRResponse{
			Text: "Name: Rex\nSpecies: Dog\nBreed: Labrador\nMicrochip: 123456789012345\n01.01.2024 Rabies Nobivac",
			Blocks: []PaddleOCRBlock{
				{Text: "Name: Rex", Confidence: 0.95, Box: [4]float64{0, 0, 100, 18}},
				{Text: "Species: Dog", Confidence: 0.94, Box: [4]float64{0, 22, 100, 40}},
				{Text: "Breed: Labrador", Confidence: 0.93, Box: [4]float64{0, 44, 100, 62}},
				{Text: "Microchip: 123456789012345", Confidence: 0.96, Box: [4]float64{0, 66, 100, 84}},
				{Text: "01.01.2024 Rabies", Confidence: 0.92, Box: [4]float64{0, 88, 100, 106}},
			},
		})
	}))
	defer ocrServer.Close()

	imagePath := writeTempImage(t)
	p := NewPaddleOCRProvider(ProviderConfig{PaddleOCRBaseURL: ocrServer.URL})
	result, err := p.ExtractPassport(imagePath)
	if err != nil {
		t.Fatalf("ExtractPassport: %v", err)
	}
	if result.PetHints["name"] != "Rex" {
		t.Fatalf("name = %q", result.PetHints["name"])
	}
	if !strings.Contains(result.RawNotes, "Rex") {
		t.Fatalf("expected OCR text in raw_notes: %q", result.RawNotes)
	}
}

func TestPaddleOCRFallbackToOllama(t *testing.T) {
	ollamaServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/chat" {
			http.NotFound(w, r)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{
			"message": map[string]string{
				"content": `{"pet_hints":{"name":"Luna"},"vaccinations":[],"treatments":[],"raw_notes":"from ollama"}`,
			},
		})
	}))
	defer ollamaServer.Close()

	// No paddle server — connection refused triggers Ollama fallback.
	imagePath := writeTempImage(t)
	p := NewPaddleOCRProvider(ProviderConfig{
		PaddleOCRBaseURL: "http://127.0.0.1:1",
		OllamaBaseURL:    ollamaServer.URL,
		OllamaModel:      "qwen2.5vl:3b",
	})
	result, err := p.ExtractPassport(imagePath)
	if err != nil {
		t.Fatalf("ExtractPassport: %v", err)
	}
	if result.PetHints["name"] != "Luna" {
		t.Fatalf("name = %q", result.PetHints["name"])
	}
	if !strings.Contains(result.RawNotes, "PaddleOCR service unavailable") {
		t.Fatalf("expected fallback note: %q", result.RawNotes)
	}
}

func TestPaddleOCRHybridUsesOllamaForHandwriting(t *testing.T) {
	ocrServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(PaddleOCRResponse{
			Text: "smudge",
			Blocks: []PaddleOCRBlock{
				{Text: "smudge", Confidence: 0.4, Box: [4]float64{0, 0, 50, 20}},
			},
		})
	}))
	defer ocrServer.Close()

	ollamaServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]any{
			"message": map[string]string{
				"content": `{"pet_hints":{"name":"HandwrittenPet"},"vaccinations":[],"treatments":[],"raw_notes":"llm"}`,
			},
		})
	}))
	defer ollamaServer.Close()

	imagePath := writeTempImage(t)
	p := NewPaddleOCRProvider(ProviderConfig{
		PaddleOCRBaseURL: ocrServer.URL,
		OllamaBaseURL:    ollamaServer.URL,
		OllamaModel:      "qwen2.5vl:3b",
	})
	result, err := p.ExtractPassport(imagePath)
	if err != nil {
		t.Fatalf("ExtractPassport: %v", err)
	}
	if result.PetHints["name"] != "HandwrittenPet" {
		t.Fatalf("name = %q", result.PetHints["name"])
	}
	if !strings.Contains(result.RawNotes, "--- OCR raw ---") {
		t.Fatalf("expected OCR supplement: %q", result.RawNotes)
	}
}

func writeTempImage(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	path := filepath.Join(dir, "passport.jpg")
	if err := os.WriteFile(path, []byte{0xFF, 0xD8, 0xFF, 0xD9}, 0o600); err != nil {
		t.Fatal(err)
	}
	return path
}
