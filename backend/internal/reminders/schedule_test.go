package reminders

import (
	"strings"
	"testing"
	"time"
)

func TestParseRemindAtRFC3339AndMoscowNaive(t *testing.T) {
	t.Parallel()

	got, err := ParseRemindAt("2026-08-20T14:00:00+03:00")
	if err != nil {
		t.Fatal(err)
	}
	want := time.Date(2026, 8, 20, 11, 0, 0, 0, time.UTC)
	if !got.Equal(want) {
		t.Fatalf("offset parse = %s want %s", got, want)
	}
	if FormatMSK(got) != "2026-08-20T14:00:00+03:00" {
		t.Fatalf("FormatMSK = %s", FormatMSK(got))
	}

	got, err = ParseRemindAt("2026-08-20T14:00:00")
	if err != nil {
		t.Fatal(err)
	}
	if !got.Equal(want) {
		t.Fatalf("naive parse = %s want %s", got, want)
	}

	got, err = ParseRemindAtFields("", "2026-08-20", "14:00")
	if err != nil {
		t.Fatal(err)
	}
	if !got.Equal(want) {
		t.Fatalf("date+time = %s", got)
	}

	got, err = ParseRemindAtFields("2026-08-20T15:00:00+03:00", "2026-01-01", "00:00")
	if err != nil {
		t.Fatal(err)
	}
	if got.Hour() != 12 {
		t.Fatalf("remind_at should win: %s", got)
	}
}

func TestAddIntervalAndAdvance(t *testing.T) {
	t.Parallel()

	from := time.Date(2026, 1, 15, 11, 0, 0, 0, time.UTC)
	got := AddInterval(from, 1, UnitMonth)
	if got.Month() != time.February || got.Day() != 15 {
		t.Fatalf("jan15+1month = %s", got)
	}

	now := time.Date(2026, 8, 20, 12, 0, 0, 0, time.UTC)
	past := time.Date(2026, 8, 18, 11, 0, 0, 0, time.UTC)
	next := AdvanceUntilFuture(past, 1, UnitDay, now)
	if !next.After(now) {
		t.Fatalf("next not in future: %s", next)
	}
	if next.Hour() != 11 || next.Day() != 21 {
		t.Fatalf("next = %s", next)
	}

	minPast := now.Add(-90 * time.Minute)
	next = AdvanceUntilFuture(minPast, 15, UnitMinute, now)
	if !next.After(now) {
		t.Fatalf("minute next not future: %s", next)
	}
}

func TestShouldSendLeadAndDue(t *testing.T) {
	t.Parallel()

	remindAt := time.Date(2026, 8, 20, 14, 0, 0, 0, time.UTC)
	val := 3
	unit := UnitHour
	now := remindAt.Add(-2 * time.Hour)
	if !ShouldSendLead(now, remindAt, &val, &unit, nil) {
		t.Fatal("expected lead")
	}
	if ShouldSendDue(now, remindAt, nil) {
		t.Fatal("due too early")
	}
	sent := remindAt
	if ShouldSendLead(now, remindAt, &val, &unit, &sent) {
		t.Fatal("lead already sent")
	}
	if !ShouldSendDue(remindAt, remindAt, nil) {
		t.Fatal("expected due at remind_at")
	}
	if ShouldSendDue(remindAt, remindAt, &sent) {
		t.Fatal("due already sent")
	}
}

func TestClassifyTreatment(t *testing.T) {
	t.Parallel()

	day := time.Date(2025, 8, 1, 0, 0, 0, 0, time.UTC)
	typ, title, ok := ClassifyTreatment("deworming", "", "Milbemax", &day)
	if !ok || typ != "deworming" || title != "Дегельминтизация" {
		t.Fatalf("deworming: %s %s %v", typ, title, ok)
	}
	typ, title, ok = ClassifyTreatment("блохи", "Капли", "Frontline", &day)
	if !ok || typ != "ectoparasite" || title != "Капли" {
		t.Fatalf("ecto: %s %s %v", typ, title, ok)
	}
	typ, _, ok = ClassifyTreatment("vitamin", "B12", "Vit", &day)
	if ok {
		t.Fatalf("vitamin should skip, got %s", typ)
	}
	typ, title, ok = ClassifyTreatment("other", "", "SomeProduct", &day)
	if !ok || typ != "custom" || title != "SomeProduct" {
		t.Fatalf("custom: %s %s %v", typ, title, ok)
	}
	_, _, ok = ClassifyTreatment("other", "", "SomeProduct", nil)
	if ok {
		t.Fatal("custom without date should skip")
	}
}

func TestVaccinationTitle(t *testing.T) {
	t.Parallel()
	if VaccinationTitle("бешенство") != "Вакцинация: бешенство" {
		t.Fatal(VaccinationTitle("бешенство"))
	}
	if VaccinationTitle("  ") != "Вакцинация" {
		t.Fatal(VaccinationTitle("  "))
	}
}

func TestFormatNotification(t *testing.T) {
	t.Parallel()
	at := time.Date(2026, 8, 20, 11, 0, 0, 0, time.UTC)
	msg := FormatNotification("ru", KindDue, "Вакцинация", "Рекс", at, "https://pitomo.example/")
	for _, part := range []string{"🔔 Напоминание: Вакцинация", "🐾 Рекс", "20.08.2026 14:00 МСК", "https://pitomo.example/app/reminders"} {
		if !strings.Contains(msg, part) {
			t.Fatalf("missing %q in %s", part, msg)
		}
	}
	lead := FormatNotification("en", KindLead, "Food", "All pets", at, "https://x")
	if !strings.Contains(lead, "Upcoming") || !strings.Contains(lead, "MSK") {
		t.Fatalf("en lead: %s", lead)
	}
}
