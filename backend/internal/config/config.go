package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	ServerPort            string
	ServerDomain          string
	PublicBaseURL         string
	AppEnv                string
	DatabaseURL           string
	JWTSecret             string
	JWTAccessTTLMinutes   int
	JWTRefreshTTLHours    int
	TelegramBotToken      string
	TelegramBotUsername   string
	TelegramWebhookSecret string
	AuthLabConfirm        bool
	InternalWorkerToken   string
	UploadDir             string
	PassportScanDir       string
	MaxUploadMB           int
	CORSOrigins           []string
	JobLeaseSecs          int
	LogLevel              string
}

func Load() (*Config, error) {
	accessTTL, _ := strconv.Atoi(getEnv("JWT_ACCESS_TTL_MINUTES", "120"))
	refreshTTL, _ := strconv.Atoi(getEnv("JWT_REFRESH_TTL_HOURS", "24"))
	maxUpload, _ := strconv.Atoi(getEnv("MAX_UPLOAD_MB", "32"))
	leaseSecs, _ := strconv.Atoi(getEnv("JOB_LEASE_SECS", "120"))

	cfg := &Config{
		ServerPort:            getEnv("SERVER_PORT", "8082"),
		ServerDomain:          getEnv("SERVER_DOMAIN", "localhost"),
		PublicBaseURL:         getEnv("PUBLIC_BASE_URL", "http://localhost:8080"),
		AppEnv:                getEnv("APP_ENV", "dev"),
		DatabaseURL:           getEnv("DATABASE_URL", ""),
		JWTSecret:             getEnv("JWT_SECRET", "dev-secret"),
		JWTAccessTTLMinutes:   accessTTL,
		JWTRefreshTTLHours:    refreshTTL,
		TelegramBotToken:      getEnv("TELEGRAM_BOT_TOKEN", ""),
		TelegramBotUsername:   getEnv("TELEGRAM_BOT_USERNAME", ""),
		TelegramWebhookSecret: getEnv("TELEGRAM_WEBHOOK_SECRET", ""),
		AuthLabConfirm:        getEnv("AUTH_LAB_CONFIRM", "0") == "1",
		InternalWorkerToken:   getEnv("INTERNAL_WORKER_TOKEN", ""),
		UploadDir:             getEnv("UPLOAD_DIR", "/data/uploads"),
		PassportScanDir:       getEnv("PASSPORT_SCAN_DIR", "/data/passport_scans"),
		MaxUploadMB:           maxUpload,
		CORSOrigins:           splitCSV(getEnv("CORS_ORIGINS", "http://localhost:5173")),
		JobLeaseSecs:          leaseSecs,
		LogLevel:              getEnv("LOG_LEVEL", "info"),
	}

	if cfg.DatabaseURL == "" {
		return nil, fmt.Errorf("DATABASE_URL is required")
	}

	return cfg, nil
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func splitCSV(s string) []string {
	parts := strings.Split(s, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p != "" {
			out = append(out, p)
		}
	}
	return out
}
