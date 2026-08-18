package handlers

import (
	"context"
	"testing"

	"github.com/go-rshok/pitomo/backend/internal/reminders"
)

type fakeBot struct {
	answered []string
	edited   int
}

func (f *fakeBot) SendMessage(context.Context, int64, string, string, any) (int64, error) {
	return 0, nil
}

func (f *fakeBot) AnswerCallbackQuery(_ context.Context, _, text string) error {
	f.answered = append(f.answered, text)
	return nil
}

func (f *fakeBot) EditMessageReplyMarkup(context.Context, int64, int64, any) error {
	f.edited++
	return nil
}

func TestHandleReminderReadCallbackInvalidData(t *testing.T) {
	t.Parallel()

	bot := &fakeBot{}
	h := &AuthHandler{tg: bot}
	h.handleReminderReadCallback(context.Background(), &telegramCallbackQuery{
		ID:   "cb1",
		From: &telegramUser{ID: 1},
		Data: "nope",
	})
	if len(bot.answered) != 1 || bot.answered[0] != reminders.CallbackReadErrorText("ru") {
		t.Fatalf("answered = %#v", bot.answered)
	}
	if bot.edited != 0 {
		t.Fatalf("should not edit on invalid data, edited=%d", bot.edited)
	}
}

func TestHandleReminderReadCallbackMissingNotification(t *testing.T) {
	t.Parallel()

	bot := &fakeBot{}
	h := &AuthHandler{tg: bot}
	h.handleReminderReadCallback(context.Background(), &telegramCallbackQuery{
		ID:   "cb2",
		From: &telegramUser{ID: 1},
		Data: "rn:123",
		Message: &telegramMessage{
			MessageID: 9,
			Chat:      &telegramChat{ID: 1},
		},
	})
	if len(bot.answered) != 1 || bot.answered[0] != reminders.CallbackReadErrorText("ru") {
		t.Fatalf("answered = %#v", bot.answered)
	}
}
