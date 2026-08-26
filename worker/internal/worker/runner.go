package worker

import (
	"log"
	"os"
	"path/filepath"
	"time"

	"github.com/go-rshok/pitomo/worker/internal/client"
	"github.com/go-rshok/pitomo/worker/internal/config"
	"github.com/go-rshok/pitomo/worker/internal/ocr"
)

type Runner struct {
	cfg       *config.Config
	api       *client.Client
	extractor *ocr.Extractor
	workerID  string
}

func NewRunner(cfg *config.Config) *Runner {
	workerID := cfg.WorkerID
	if workerID == "" {
		hostname, _ := os.Hostname()
		workerID = hostname
	}
	api := client.New(cfg.InternalAPIBase, cfg.InternalWorkerToken)
	return &Runner{
		cfg: cfg,
		api: api,
		extractor: ocr.NewExtractor(func() ocr.ProviderConfig {
			return resolveOCRConfig(cfg, api)
		}),
		workerID: workerID,
	}
}

func resolveOCRConfig(cfg *config.Config, api *client.Client) ocr.ProviderConfig {
	fallback := cfg.OCRProviderConfig()
	settings, err := api.GetOCRSettings()
	if err != nil {
		log.Printf("ocr settings from API unavailable, using env fallback: %v", err)
		return fallback
	}
	paddleBaseURL := settings.PaddleOCR.BaseURL
	if paddleBaseURL == "" {
		paddleBaseURL = cfg.PaddleOCRBaseURL
	}
	return ocr.ProviderConfig{
		ActiveProvider:    settings.ActiveProvider,
		OpenAIAPIKey:      settings.OpenAI.APIKey,
		OpenAIBaseURL:     cfg.OpenAIBaseURL,
		OpenAIModel:       settings.OpenAI.Model,
		OllamaBaseURL:     settings.Ollama.BaseURL,
		OllamaModel:       settings.Ollama.Model,
		RecognitionPasses: settings.Ollama.RecognitionPasses,
		PaddleOCRBaseURL:  paddleBaseURL,
	}
}

func (r *Runner) Run(stop <-chan struct{}) {
	ticker := time.NewTicker(3 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-stop:
			return
		case <-ticker.C:
			r.processOne()
		}
	}
}

func (r *Runner) processOne() {
	job, err := r.api.Claim(r.workerID)
	if err != nil {
		log.Printf("claim error: %v", err)
		return
	}
	if job == nil {
		return
	}

	log.Printf("processing scan %s", job.ID)
	imagePath := job.FilePath
	if !filepath.IsAbs(imagePath) {
		imagePath = filepath.Join(r.cfg.PassportScanDir, job.FilePath)
	}

	heartbeat := time.NewTicker(time.Duration(r.cfg.JobHeartbeatSecs) * time.Second)
	done := make(chan struct{})
	go func() {
		for {
			select {
			case <-done:
				return
			case <-heartbeat.C:
				if err := r.api.Heartbeat(job.ID, r.workerID); err != nil {
					log.Printf("heartbeat error: %v", err)
				}
			}
		}
	}()

	result, err := r.extractor.ExtractPassport(imagePath)
	close(done)
	heartbeat.Stop()

	if err != nil {
		log.Printf("ocr error for %s: %v", job.ID, err)
		_ = r.api.Fail(job.ID, r.workerID, err.Error())
		return
	}

	payload := client.CompletePayload{
		PetHints:     result.PetHints,
		Vaccinations: result.Vaccinations,
		Treatments:   result.Treatments,
	}
	if err := r.api.Complete(job.ID, r.workerID, payload); err != nil {
		log.Printf("complete error: %v", err)
		return
	}
	log.Printf("completed scan %s", job.ID)
}
