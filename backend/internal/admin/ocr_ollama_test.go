package admin

import (
	"bytes"
	"strings"
	"testing"
)

func TestReadOllamaPullStreamPercent(t *testing.T) {
	raw := strings.Join([]string{
		`{"status":"pulling manifest"}`,
		`{"status":"downloading","digest":"sha256:abc","total":1000,"completed":250}`,
		`{"status":"success"}`,
	}, "\n")
	var percents []float64
	var statuses []string
	err := readOllamaPullStream(bytes.NewReader([]byte(raw)), func(p ollamaPullProgress) {
		statuses = append(statuses, p.Status)
		if p.Percent > 0 {
			percents = append(percents, p.Percent)
		}
	})
	if err != nil {
		t.Fatalf("readOllamaPullStream: %v", err)
	}
	if len(percents) != 1 || percents[0] != 25 {
		t.Fatalf("percents = %v", percents)
	}
	if statuses[len(statuses)-1] != "success" {
		t.Fatalf("last status = %q", statuses[len(statuses)-1])
	}
}

func TestReadOllamaPullStreamError(t *testing.T) {
	raw := `{"error":"file does not exist"}` + "\n"
	err := readOllamaPullStream(bytes.NewReader([]byte(raw)), func(p ollamaPullProgress) {})
	if err == nil || !strings.Contains(err.Error(), "file does not exist") {
		t.Fatalf("expected pull error, got %v", err)
	}
}
