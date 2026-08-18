package reminders

import (
	"fmt"
	"strings"
	"time"
)

const (
	UnitMinute = "minute"
	UnitHour   = "hour"
	UnitDay    = "day"
	UnitMonth  = "month"

	StatusActive    = "active"
	StatusCompleted = "completed"

	KindLead = "lead"
	KindDue  = "due"
)

// Moscow is always UTC+3 with no DST, as required by the product.
var Moscow = time.FixedZone("MSK", 3*3600)

var reminderTypes = map[string]struct{}{
	"vaccination":  {},
	"deworming":    {},
	"ectoparasite": {},
	"vet":          {},
	"food":         {},
	"grooming":     {},
	"medication":   {},
	"custom":       {},
}

func ValidType(t string) bool {
	_, ok := reminderTypes[t]
	return ok
}

func ValidIntervalUnit(u string) bool {
	switch u {
	case UnitMinute, UnitHour, UnitDay, UnitMonth:
		return true
	default:
		return false
	}
}

func ValidNotifyBeforeUnit(u string) bool {
	switch u {
	case UnitMinute, UnitHour, UnitDay:
		return true
	default:
		return false
	}
}

func FormatMSK(t time.Time) string {
	return t.In(Moscow).Truncate(time.Second).Format(time.RFC3339)
}

func TruncateUTC(t time.Time) time.Time {
	return t.UTC().Truncate(time.Second)
}

// ParseRemindAt parses RFC3339 (with offset) or a naive datetime as Moscow time.
func ParseRemindAt(s string) (time.Time, error) {
	s = strings.TrimSpace(s)
	if s == "" {
		return time.Time{}, fmt.Errorf("empty datetime")
	}
	if t, err := time.Parse(time.RFC3339, s); err == nil {
		return TruncateUTC(t), nil
	}
	if t, err := time.Parse(time.RFC3339Nano, s); err == nil {
		return TruncateUTC(t), nil
	}
	layouts := []string{
		"2006-01-02T15:04:05",
		"2006-01-02T15:04",
		"2006-01-02 15:04:05",
		"2006-01-02 15:04",
		"2006-01-02",
	}
	for _, layout := range layouts {
		if t, err := time.ParseInLocation(layout, s, Moscow); err == nil {
			return TruncateUTC(t), nil
		}
	}
	return time.Time{}, fmt.Errorf("invalid datetime")
}

// ParseRemindAtFields prefers remindAt when set, otherwise date+time as Moscow.
func ParseRemindAtFields(remindAt, date, clock string) (time.Time, error) {
	remindAt = strings.TrimSpace(remindAt)
	if remindAt != "" {
		return ParseRemindAt(remindAt)
	}
	date = strings.TrimSpace(date)
	clock = strings.TrimSpace(clock)
	if date == "" {
		return time.Time{}, fmt.Errorf("empty datetime")
	}
	if clock == "" {
		clock = "00:00:00"
	}
	return ParseRemindAt(date + "T" + clock)
}

func AddInterval(from time.Time, value int, unit string) time.Time {
	from = TruncateUTC(from)
	if value < 1 {
		return from
	}
	switch unit {
	case UnitMinute:
		return from.Add(time.Duration(value) * time.Minute)
	case UnitHour:
		return from.Add(time.Duration(value) * time.Hour)
	case UnitDay:
		return from.AddDate(0, 0, value)
	case UnitMonth:
		return from.AddDate(0, value, 0)
	default:
		return from
	}
}

// AdvanceUntilFuture adds the interval until the result is after now.
func AdvanceUntilFuture(from time.Time, value int, unit string, now time.Time) time.Time {
	from = TruncateUTC(from)
	now = TruncateUTC(now)
	if value < 1 || !ValidIntervalUnit(unit) {
		return now.Add(time.Minute)
	}

	switch unit {
	case UnitMinute, UnitHour:
		var d time.Duration
		if unit == UnitMinute {
			d = time.Duration(value) * time.Minute
		} else {
			d = time.Duration(value) * time.Hour
		}
		if d <= 0 {
			return now.Add(time.Minute)
		}
		elapsed := now.Sub(from)
		if elapsed < 0 {
			return from
		}
		steps := elapsed/d + 1
		next := from.Add(steps * d)
		for !next.After(now) {
			steps++
			next = from.Add(steps * d)
			if steps > 1_000_000 {
				return now.Add(d)
			}
		}
		return next
	case UnitDay:
		return addDateUntilFuture(from, now, 0, 0, value)
	case UnitMonth:
		return addDateUntilFuture(from, now, 0, value, 0)
	default:
		return now.Add(time.Minute)
	}
}

func addDateUntilFuture(from, now time.Time, years, months, days int) time.Time {
	n := 1
	for {
		next := from.AddDate(years*n, months*n, days*n)
		if next.After(now) {
			return TruncateUTC(next)
		}
		n++
		if n > 100_000 {
			return TruncateUTC(now.AddDate(years, months, days))
		}
	}
}

func NotifyBeforeDelta(remindAt time.Time, value int, unit string) (time.Time, bool) {
	if value < 1 || !ValidNotifyBeforeUnit(unit) {
		return time.Time{}, false
	}
	remindAt = TruncateUTC(remindAt)
	switch unit {
	case UnitMinute:
		return remindAt.Add(-time.Duration(value) * time.Minute), true
	case UnitHour:
		return remindAt.Add(-time.Duration(value) * time.Hour), true
	case UnitDay:
		return remindAt.AddDate(0, 0, -value), true
	default:
		return time.Time{}, false
	}
}

func timesDistinct(stored *time.Time, current time.Time) bool {
	if stored == nil {
		return true
	}
	return !TruncateUTC(*stored).Equal(TruncateUTC(current))
}

func ShouldSendLead(now, remindAt time.Time, notifyValue *int, notifyUnit *string, leadSentFor *time.Time) bool {
	if notifyValue == nil || notifyUnit == nil {
		return false
	}
	leadAt, ok := NotifyBeforeDelta(remindAt, *notifyValue, *notifyUnit)
	if !ok {
		return false
	}
	if TruncateUTC(now).Before(leadAt) {
		return false
	}
	return timesDistinct(leadSentFor, remindAt)
}

func ShouldSendDue(now, remindAt time.Time, dueSentFor *time.Time) bool {
	if TruncateUTC(now).Before(TruncateUTC(remindAt)) {
		return false
	}
	return timesDistinct(dueSentFor, remindAt)
}
