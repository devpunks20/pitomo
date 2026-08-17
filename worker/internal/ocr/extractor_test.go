package ocr

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestNewProviderOpenAI(t *testing.T) {
	p, err := NewProvider(ProviderConfig{ActiveProvider: "openai"})
	if err != nil || p == nil {
		t.Fatalf("NewProvider(openai): %v", err)
	}
}

func TestNewProviderOllama(t *testing.T) {
	p, err := NewProvider(ProviderConfig{ActiveProvider: "ollama"})
	if err != nil || p == nil {
		t.Fatalf("NewProvider(ollama): %v", err)
	}
}

func TestNewProviderPaddleOCR(t *testing.T) {
	p, err := NewProvider(ProviderConfig{ActiveProvider: "paddleocr"})
	if err != nil || p == nil {
		t.Fatalf("NewProvider(paddleocr): %v", err)
	}
}

func TestNewProviderUnsupported(t *testing.T) {
	_, err := NewProvider(ProviderConfig{ActiveProvider: "unknown"})
	if err == nil {
		t.Fatal("expected error for unsupported provider")
	}
}

func TestPaddleOCRFallbackWithoutOllama(t *testing.T) {
	dir := t.TempDir()
	imagePath := filepath.Join(dir, "passport.jpg")
	if err := os.WriteFile(imagePath, []byte{0xFF, 0xD8, 0xFF, 0xD9}, 0o600); err != nil {
		t.Fatal(err)
	}

	p := NewPaddleOCRProvider(ProviderConfig{
		PaddleOCRBaseURL: "http://127.0.0.1:1",
		OllamaBaseURL:    "",
	})
	result, err := p.ExtractPassport(imagePath)
	if err != nil {
		t.Fatalf("ExtractPassport: %v", err)
	}
	if !strings.Contains(result.RawNotes, "PaddleOCR service unavailable") {
		t.Fatalf("expected fallback note: %q", result.RawNotes)
	}
}

func TestOpenAIStubWithoutKey(t *testing.T) {
	p := NewOpenAIProvider(ProviderConfig{})
	result, err := p.ExtractPassport("/tmp/nonexistent.jpg")
	if err != nil {
		t.Fatalf("ExtractPassport: %v", err)
	}
	if result.PetHints["note"] == "" {
		t.Fatal("expected stub note")
	}
}

func TestOllamaStubWithoutBaseURL(t *testing.T) {
	p := NewOllamaProvider(ProviderConfig{})
	result, err := p.ExtractPassport("/tmp/nonexistent.jpg")
	if err != nil {
		t.Fatalf("ExtractPassport: %v", err)
	}
	if result.RawNotes == "" {
		t.Fatal("expected stub note")
	}
}

func TestParseExtractionJSON(t *testing.T) {
	raw := `{"pet_hints":{"name":"Rex"},"vaccinations":[],"treatments":[],"raw_notes":"ok"}`
	result, err := parseExtractionJSON(raw)
	if err != nil {
		t.Fatal(err)
	}
	if result.PetHints["name"] != "Rex" {
		t.Fatalf("unexpected pet_hints: %+v", result.PetHints)
	}
}
