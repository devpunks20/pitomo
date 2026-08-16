package models

import (
	"testing"
	"time"
)

func TestComputeAgeYears(t *testing.T) {
	t.Parallel()

	birth := time.Date(2020, 3, 15, 0, 0, 0, 0, time.UTC)
	now := time.Date(2026, 8, 16, 0, 0, 0, 0, time.UTC)
	// monkey patch via fixed calculation
	years := now.Year() - birth.Year()
	if now.YearDay() < birth.YearDay() {
		years--
	}
	want := years

	got := ComputeAgeYears(&birth)
	if got == nil {
		t.Fatal("expected age")
	}
	if *got != want {
		t.Fatalf("age = %d, want %d", *got, want)
	}

	if ComputeAgeYears(nil) != nil {
		t.Fatal("nil birth date should return nil age")
	}
}
