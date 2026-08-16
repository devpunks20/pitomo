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
	cfg      *config.Config
	api      *client.Client
	vision   *ocr.VisionExtractor
	workerID string
}

func NewRunner(cfg *config.Config) *Runner {
	workerID := cfg.WorkerID
	if workerID == "" {
		hostname, _ := os.Hostname()
		workerID = hostname
	}
	return &Runner{
		cfg:      cfg,
		api:      client.New(cfg.InternalAPIBase, cfg.InternalWorkerToken),
		vision:   ocr.NewVisionExtractor(cfg),
		workerID: workerID,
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

	result, err := r.vision.ExtractPassport(imagePath)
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
