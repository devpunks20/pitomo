package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"

	"github.com/go-rshok/pitomo/backend/internal/admin"
	"github.com/go-rshok/pitomo/backend/internal/auth"
	"github.com/go-rshok/pitomo/backend/internal/config"
	"github.com/go-rshok/pitomo/backend/internal/db"
	"github.com/go-rshok/pitomo/backend/internal/handlers"
	appmw "github.com/go-rshok/pitomo/backend/internal/middleware"
	"github.com/go-rshok/pitomo/backend/internal/pdf"
	"github.com/go-rshok/pitomo/backend/internal/reminders"
	"github.com/go-rshok/pitomo/backend/internal/telegram"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("config: %v", err)
	}

	ctx := context.Background()
	if err := db.Migrate(ctx, cfg.DatabaseURL, migrationsDir()); err != nil {
		log.Fatalf("migrate: %v", err)
	}

	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("db: %v", err)
	}
	defer pool.Close()

	if webhookURL, err := telegram.SyncWebhook(ctx, cfg.TelegramBotToken, cfg.PublicBaseURL, cfg.TelegramWebhookSecret); err != nil {
		if cfg.TelegramBotToken != "" {
			log.Fatalf("telegram webhook: %v", err)
		}
		log.Printf("telegram webhook: %v", err)
	} else if webhookURL != "" {
		log.Printf("telegram webhook synced: %s", webhookURL)
	}

	authSvc := auth.NewService(pool, cfg)
	authH := handlers.NewAuthHandler(authSvc, cfg, pool)
	petsH := handlers.NewPetsHandler(pool, cfg, authSvc)
	remindersH := handlers.NewRemindersHandler(pool)
	internalH := handlers.NewInternalHandler(pool, cfg)
	scansH := handlers.NewPassportScansHandler(pool, cfg)

	tgClient := telegram.NewClient(cfg.TelegramBotToken)
	reminderSched := reminders.NewScheduler(pool, tgClient, cfg.PublicBaseURL)

	if logoPath := os.Getenv("PITOMO_LOGO_PATH"); logoPath != "" {
		pdf.SetLogoPath(logoPath)
	} else if _, err := os.Stat("assets/logo.png"); err == nil {
		pdf.SetLogoPath("assets/logo.png")
	}

	r := chi.NewRouter()
	r.Use(chimw.RequestID)
	r.Use(chimw.RealIP)
	r.Use(chimw.Logger)
	r.Use(chimw.Recoverer)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   cfg.CORSOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	r.Get("/health", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/plain")
		_, _ = w.Write([]byte("ok"))
	})

	r.Post("/auth/tg/start", authH.Start)
	r.Get("/auth/tg/status", authH.Status)
	r.Post("/auth/tg/lab-confirm", authH.LabConfirm)
	r.Post("/auth/refresh", authH.Refresh)
	r.Post("/tg/webhook", authH.Webhook)

	adminH := admin.NewHandler(pool, authSvc, cfg.UploadDir, cfg.PassportScanDir)
	admin.Mount(r, authSvc, adminH)

	r.Route("/internal", func(ir chi.Router) {
		ir.Use(appmw.InternalToken(cfg.InternalWorkerToken))
		ir.Post("/scans/claim", internalH.ClaimScan)
		ir.Post("/scans/{id}/heartbeat", internalH.HeartbeatScan)
		ir.Post("/scans/{id}/complete", internalH.CompleteScan)
		ir.Post("/scans/{id}/fail", internalH.FailScan)
		ir.Post("/scans", internalH.CreateScanStub)
		ir.Get("/settings/ocr", internalH.GetOCRSettings)
	})

	r.Group(func(pr chi.Router) {
		pr.Use(appmw.JWT(authSvc.Tokens()))
		pr.Get("/me", authH.Me)
		pr.Put("/me", authH.UpdateMe)
		pr.Route("/pets", func(p chi.Router) {
			p.Get("/", petsH.List)
			p.Post("/", petsH.Create)
			p.Get("/{id}", petsH.Get)
			p.Put("/{id}", petsH.Update)
			p.Delete("/{id}", petsH.Delete)
			p.Post("/{id}/photo", petsH.UploadPhoto)
			p.Get("/{id}/photo", petsH.GetPhoto)
			p.Get("/{id}/passport.pdf", petsH.ExportPassportPDF)
		})
		pr.Route("/reminders", func(rr chi.Router) {
			rr.Get("/", remindersH.List)
			rr.Post("/", remindersH.Create)
			rr.Get("/suggestions", remindersH.Suggestions)
			rr.Get("/{id}", remindersH.Get)
			rr.Put("/{id}", remindersH.Update)
			rr.Delete("/{id}", remindersH.Delete)
			rr.Post("/{id}/complete", remindersH.Complete)
		})
		pr.Route("/reminder-notifications", func(nr chi.Router) {
			nr.Get("/", remindersH.ListNotifications)
			nr.Post("/{id}/read", remindersH.MarkNotificationRead)
			nr.Delete("/{id}", remindersH.DeleteNotification)
		})
		pr.Route("/passport-scans", func(sr chi.Router) {
			sr.Post("/", scansH.Upload)
			sr.Get("/{id}", scansH.Get)
		})
	})

	addr := fmt.Sprintf(":%s", cfg.ServerPort)
	srv := &http.Server{
		Addr:         addr,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		log.Printf("pitomo-api listening on %s", addr)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("listen: %v", err)
		}
	}()

	schedCtx, schedCancel := context.WithCancel(context.Background())
	defer schedCancel()
	go reminderSched.Run(schedCtx)

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	schedCancel()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}

func migrationsDir() string {
	if v := os.Getenv("MIGRATIONS_DIR"); v != "" {
		return v
	}
	return "./migrations"
}
