package main

import (
	"log"
	"os"
	"os/signal"
	"syscall"

	"github.com/go-rshok/pitomo/worker/internal/config"
	"github.com/go-rshok/pitomo/worker/internal/health"
	appworker "github.com/go-rshok/pitomo/worker/internal/worker"
)

func main() {
	cfg := config.Load()
	healthSrv := health.StartServer(cfg.WorkerPort)

	runner := appworker.NewRunner(cfg)
	stop := make(chan struct{})
	go runner.Run(stop)

	log.Printf("pitomo-worker started on :%s", cfg.WorkerPort)

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig
	close(stop)
	_ = healthSrv.Close()
}
