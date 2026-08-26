package config

import (
	"os"
	"strconv"

	"github.com/go-rshok/pitomo/worker/internal/ocr"
)

type Config struct {
	InternalAPIBase     string
	InternalWorkerToken string
	WorkerID            string
	JobHeartbeatSecs    int
	PassportScanDir     string
	WorkerPort          string
	OpenAIAPIKey        string
	OpenAIBaseURL       string
	OpenAIVisionModel   string
	OllamaBaseURL       string
	OllamaModel         string
	PaddleOCRBaseURL    string
	VisionProvider      string
	LogLevel            string
}

func Load() *Config {
	heartbeat, _ := strconv.Atoi(getEnv("JOB_HEARTBEAT_SECS", "30"))
	return &Config{
		InternalAPIBase:     getEnv("INTERNAL_API_BASE", "http://pitomo_api:8082"),
		InternalWorkerToken: getEnv("INTERNAL_WORKER_TOKEN", ""),
		WorkerID:            getEnv("WORKER_ID", ""),
		JobHeartbeatSecs:    heartbeat,
		PassportScanDir:     getEnv("PASSPORT_SCAN_DIR", "/data/passport_scans"),
		WorkerPort:          getEnv("WORKER_PORT", "8090"),
		OpenAIAPIKey:        getEnv("OPENAI_API_KEY", ""),
		OpenAIBaseURL:       getEnv("OPENAI_BASE_URL", "https://api.openai.com/v1"),
		OpenAIVisionModel:   getEnv("OPENAI_VISION_MODEL", "gpt-4o-mini"),
		OllamaBaseURL:       getEnv("OLLAMA_BASE_URL", "http://pitomo-ollama:11434"),
		OllamaModel:         getEnv("OLLAMA_MODEL", "qwen2.5vl:3b"),
		PaddleOCRBaseURL:    getEnv("PADDLEOCR_BASE_URL", "http://pitomo-paddleocr:8080"),
		VisionProvider:      getEnv("VISION_PROVIDER", "openai"),
		LogLevel:            getEnv("LOG_LEVEL", "info"),
	}
}

// OCRProviderConfig returns env-based OCR settings used when the internal API is unavailable.
func (c *Config) OCRProviderConfig() ocr.ProviderConfig {
	return ocr.ProviderConfig{
		ActiveProvider:    c.VisionProvider,
		OpenAIAPIKey:      c.OpenAIAPIKey,
		OpenAIBaseURL:     c.OpenAIBaseURL,
		OpenAIModel:       c.OpenAIVisionModel,
		OllamaBaseURL:     c.OllamaBaseURL,
		OllamaModel:       c.OllamaModel,
		RecognitionPasses: ocr.ClampRecognitionPasses(0),
		PaddleOCRBaseURL:  c.PaddleOCRBaseURL,
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
