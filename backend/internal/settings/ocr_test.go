package settings

import (
	"testing"
)

func TestMaskAPIKey(t *testing.T) {
	tests := []struct {
		in, want string
	}{
		{"", ""},
		{"abc", "sk-...****"},
		{"sk-test-key-1234", "sk-...1234"},
	}
	for _, tc := range tests {
		if got := MaskAPIKey(tc.in); got != tc.want {
			t.Errorf("MaskAPIKey(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestIsMaskedAPIKey(t *testing.T) {
	if !IsMaskedAPIKey("sk-...1234") {
		t.Fatal("expected masked key")
	}
	if IsMaskedAPIKey("sk-real-key") {
		t.Fatal("expected unmasked key")
	}
}

func TestApplyActiveProvider(t *testing.T) {
	cfg := OCRSettings{ActiveProvider: "ollama"}
	applyActiveProvider(&cfg)
	if cfg.OpenAI.Enabled || cfg.PaddleOCR.Enabled || !cfg.Ollama.Enabled {
		t.Fatalf("unexpected enabled flags: %+v", cfg)
	}
}

func TestValidateOCRInvalidProvider(t *testing.T) {
	cfg := OCRSettings{ActiveProvider: "unknown"}
	if err := validateOCR(&cfg); err == nil {
		t.Fatal("expected error for invalid provider")
	}
}

func TestValidateOCRInvalidModel(t *testing.T) {
	cfg := OCRSettings{ActiveProvider: "openai", OpenAI: OpenAIConfig{Model: "gpt-5"}}
	if err := validateOCR(&cfg); err == nil {
		t.Fatal("expected error for invalid model")
	}
}

func TestValidateOCRInvalidOllamaModel(t *testing.T) {
	cfg := OCRSettings{ActiveProvider: "ollama", Ollama: OllamaConfig{Model: "unknown-model"}}
	if err := validateOCR(&cfg); err == nil {
		t.Fatal("expected error for invalid ollama model")
	}
}

func TestValidateOCRValidOllamaModel(t *testing.T) {
	cfg := OCRSettings{ActiveProvider: "ollama", Ollama: OllamaConfig{Model: DefaultOllamaModel}}
	if err := validateOCR(&cfg); err != nil {
		t.Fatalf("expected valid ollama model: %v", err)
	}
}

func TestMergeOCRUpdatePreservesKey(t *testing.T) {
	current := OCRSettings{OpenAI: OpenAIConfig{APIKey: "sk-secret-key-9999"}}
	update := OCRSettings{OpenAI: OpenAIConfig{APIKey: MaskAPIKey("sk-secret-key-9999")}}
	merged := MergeOCRUpdate(current, update)
	if merged.OpenAI.APIKey != "sk-secret-key-9999" {
		t.Fatalf("api key not preserved: %q", merged.OpenAI.APIKey)
	}
}

func TestDefaultOCRSettings(t *testing.T) {
	cfg := DefaultOCRSettings()
	if cfg.ActiveProvider != "openai" {
		t.Fatalf("default provider = %q", cfg.ActiveProvider)
	}
	if cfg.Ollama.Model != DefaultOllamaModel {
		t.Fatalf("default ollama model = %q", cfg.Ollama.Model)
	}
	if cfg.Ollama.BaseURL != DefaultOllamaBaseURL {
		t.Fatalf("default ollama base_url = %q", cfg.Ollama.BaseURL)
	}
	if cfg.Ollama.RecognitionPasses != DefaultRecognitionPasses {
		t.Fatalf("default recognition_passes = %d", cfg.Ollama.RecognitionPasses)
	}
	if cfg.PaddleOCR.BaseURL != DefaultPaddleOCRBaseURL {
		t.Fatalf("default paddleocr base_url = %q", cfg.PaddleOCR.BaseURL)
	}
}

func TestNormalizeOCRPaddleOCRBaseURL(t *testing.T) {
	cfg := OCRSettings{ActiveProvider: "paddleocr"}
	normalizeOCR(&cfg)
	if cfg.PaddleOCR.BaseURL != DefaultPaddleOCRBaseURL {
		t.Fatalf("normalized paddleocr base_url = %q", cfg.PaddleOCR.BaseURL)
	}
}

func TestClampRecognitionPasses(t *testing.T) {
	tests := []struct {
		in, want int
	}{
		{0, DefaultRecognitionPasses},
		{-1, DefaultRecognitionPasses},
		{1, 1},
		{2, 2},
		{8, 8},
		{9, MaxRecognitionPasses},
	}
	for _, tc := range tests {
		if got := ClampRecognitionPasses(tc.in); got != tc.want {
			t.Errorf("ClampRecognitionPasses(%d) = %d, want %d", tc.in, got, tc.want)
		}
	}
}

func TestNormalizeOCRRecognitionPasses(t *testing.T) {
	cfg := OCRSettings{ActiveProvider: "ollama", Ollama: OllamaConfig{RecognitionPasses: 0}}
	normalizeOCR(&cfg)
	if cfg.Ollama.RecognitionPasses != DefaultRecognitionPasses {
		t.Fatalf("normalized recognition_passes = %d", cfg.Ollama.RecognitionPasses)
	}
	cfg.Ollama.RecognitionPasses = 99
	normalizeOCR(&cfg)
	if cfg.Ollama.RecognitionPasses != MaxRecognitionPasses {
		t.Fatalf("clamped recognition_passes = %d", cfg.Ollama.RecognitionPasses)
	}
}
