package settings

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const OCRSettingsKey = "ocr"

// OpenAIModels lists vision-capable models from cheapest to most expensive.
var OpenAIModels = []string{
	"gpt-4o-mini",
	"gpt-4.1-mini",
	"gpt-4o",
	"gpt-4.1",
	"gpt-5.4",
}

// OllamaModels lists vision-capable models for local passport OCR (smallest first).
var OllamaModels = []string{
	"qwen2.5vl:3b",
	"qwen2.5vl:7b",
	"llava:7b",
	"minicpm-v",
	"llava:latest",
}

const DefaultOllamaModel = "qwen2.5vl:3b"
const DefaultOllamaBaseURL = "http://pitomo-ollama:11434"
const DefaultPaddleOCRBaseURL = "http://pitomo-paddleocr:8080"
const DefaultOpenAIModel = "gpt-4o-mini"

const (
	DefaultRecognitionPasses = 2
	MinRecognitionPasses     = 1
	MaxRecognitionPasses     = 8
)

type OpenAIConfig struct {
	Enabled bool   `json:"enabled"`
	APIKey  string `json:"api_key"`
	Model   string `json:"model"`
}

type OllamaConfig struct {
	Enabled           bool   `json:"enabled"`
	BaseURL           string `json:"base_url"`
	Model             string `json:"model"`
	RecognitionPasses int    `json:"recognition_passes"`
}

type PaddleOCRConfig struct {
	Enabled bool   `json:"enabled"`
	BaseURL string `json:"base_url"`
}

type OCRSettings struct {
	ActiveProvider string          `json:"active_provider"`
	OpenAI         OpenAIConfig    `json:"openai"`
	Ollama         OllamaConfig    `json:"ollama"`
	PaddleOCR      PaddleOCRConfig `json:"paddleocr"`
}

func DefaultOCRSettings() OCRSettings {
	return OCRSettings{
		ActiveProvider: "openai",
		OpenAI: OpenAIConfig{
			Enabled: true,
			Model:   DefaultOpenAIModel,
		},
		Ollama: OllamaConfig{
			Enabled:           false,
			BaseURL:           DefaultOllamaBaseURL,
			Model:             DefaultOllamaModel,
			RecognitionPasses: DefaultRecognitionPasses,
		},
		PaddleOCR: PaddleOCRConfig{
			Enabled: false,
			BaseURL: DefaultPaddleOCRBaseURL,
		},
	}
}

type Store struct {
	pool *pgxpool.Pool
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

func (s *Store) GetOCR(ctx context.Context) (OCRSettings, error) {
	var raw []byte
	err := s.pool.QueryRow(ctx, `SELECT value FROM app_settings WHERE key = $1`, OCRSettingsKey).Scan(&raw)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return DefaultOCRSettings(), nil
		}
		return OCRSettings{}, err
	}
	var cfg OCRSettings
	if err := json.Unmarshal(raw, &cfg); err != nil {
		return OCRSettings{}, fmt.Errorf("parse ocr settings: %w", err)
	}
	normalizeOCR(&cfg)
	return cfg, nil
}

func (s *Store) SaveOCR(ctx context.Context, cfg OCRSettings) error {
	if err := validateOCR(&cfg); err != nil {
		return err
	}
	applyActiveProvider(&cfg)
	raw, err := json.Marshal(cfg)
	if err != nil {
		return err
	}
	_, err = s.pool.Exec(ctx, `
		INSERT INTO app_settings (key, value, updated_at)
		VALUES ($1, $2, NOW())
		ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
	`, OCRSettingsKey, raw)
	return err
}

func MaskAPIKey(key string) string {
	if key == "" {
		return ""
	}
	if len(key) <= 4 {
		return "sk-...****"
	}
	return "sk-..." + key[len(key)-4:]
}

func IsMaskedAPIKey(key string) bool {
	return strings.HasPrefix(key, "sk-...")
}

func OCRSettingsForAdmin(cfg OCRSettings) OCRSettings {
	out := cfg
	out.OpenAI.APIKey = MaskAPIKey(cfg.OpenAI.APIKey)
	return out
}

func normalizeOCR(cfg *OCRSettings) {
	if cfg.ActiveProvider == "" {
		cfg.ActiveProvider = "openai"
	}
	if cfg.OpenAI.Model == "" {
		cfg.OpenAI.Model = DefaultOpenAIModel
	}
	if cfg.Ollama.BaseURL == "" {
		cfg.Ollama.BaseURL = DefaultOllamaBaseURL
	}
	if cfg.Ollama.Model == "" {
		cfg.Ollama.Model = DefaultOllamaModel
	}
	cfg.Ollama.RecognitionPasses = ClampRecognitionPasses(cfg.Ollama.RecognitionPasses)
	if cfg.PaddleOCR.BaseURL == "" {
		cfg.PaddleOCR.BaseURL = DefaultPaddleOCRBaseURL
	}
}

// ClampRecognitionPasses clamps multi-pass OCR count to 1..8 (default 2 when out of range low).
func ClampRecognitionPasses(n int) int {
	if n < MinRecognitionPasses {
		return DefaultRecognitionPasses
	}
	if n > MaxRecognitionPasses {
		return MaxRecognitionPasses
	}
	return n
}

func validateOCR(cfg *OCRSettings) error {
	normalizeOCR(cfg)
	switch cfg.ActiveProvider {
	case "openai", "ollama", "paddleocr":
	default:
		return fmt.Errorf("invalid active_provider: %s", cfg.ActiveProvider)
	}
	if cfg.OpenAI.Model != "" && !isValidOpenAIModel(cfg.OpenAI.Model) {
		return fmt.Errorf("invalid openai model: %s", cfg.OpenAI.Model)
	}
	if cfg.Ollama.Model != "" && !isValidOllamaModel(cfg.Ollama.Model) {
		return fmt.Errorf("invalid ollama model: %s", cfg.Ollama.Model)
	}
	return nil
}

func isValidOpenAIModel(model string) bool {
	for _, m := range OpenAIModels {
		if m == model {
			return true
		}
	}
	return false
}

func isValidOllamaModel(model string) bool {
	for _, m := range OllamaModels {
		if m == model {
			return true
		}
	}
	return false
}

func applyActiveProvider(cfg *OCRSettings) {
	cfg.OpenAI.Enabled = cfg.ActiveProvider == "openai"
	cfg.Ollama.Enabled = cfg.ActiveProvider == "ollama"
	cfg.PaddleOCR.Enabled = cfg.ActiveProvider == "paddleocr"
}

func MergeOCRUpdate(current, update OCRSettings) OCRSettings {
	out := update
	if IsMaskedAPIKey(update.OpenAI.APIKey) || update.OpenAI.APIKey == "" && current.OpenAI.APIKey != "" {
		out.OpenAI.APIKey = current.OpenAI.APIKey
	}
	return out
}
