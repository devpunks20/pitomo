package telegram

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
)

func LoginSuccessMessage(appURL string) string {
	base := strings.TrimRight(strings.TrimSpace(appURL), "/")
	if base == "" {
		base = "https://pitomo.go-rshok.ru"
	}
	return fmt.Sprintf(
		"🐾 <b>Добро пожаловать в Pitomo!</b>\n\n"+
			"Вход через Telegram выполнен — можно возвращаться на сайт.\n"+
			"Ваш цифровой паспорт питомца уже ждёт 🐶\n\n"+
			`<a href="%s/app">Открыть личный кабинет</a>`,
		base,
	)
}

func LoginFailedMessage(appURL string) string {
	base := strings.TrimRight(strings.TrimSpace(appURL), "/")
	if base == "" {
		base = "https://pitomo.go-rshok.ru"
	}
	return fmt.Sprintf(
		"🐾 <b>Не удалось войти в Pitomo</b>\n\n"+
			"Ссылка для входа недействительна или истекла.\n"+
			"Вернитесь на сайт и попробуйте снова.\n\n"+
			`<a href="%s/auth">Повторить вход</a>`,
		base,
	)
}

func (c *Client) SendMessage(ctx context.Context, chatID int64, text, parseMode string, replyMarkup any) (int64, error) {
	if strings.TrimSpace(c.token) == "" {
		return 0, nil
	}

	payload := map[string]any{
		"chat_id":                  chatID,
		"text":                     text,
		"disable_web_page_preview": true,
	}
	if parseMode != "" {
		payload["parse_mode"] = parseMode
	}
	if replyMarkup != nil {
		payload["reply_markup"] = replyMarkup
	}

	body, err := c.postJSON(ctx, "sendMessage", payload)
	if err != nil {
		return 0, err
	}

	var parsed apiResponse
	if err := json.Unmarshal(body, &parsed); err != nil {
		return 0, fmt.Errorf("telegram sendMessage: decode response: %w", err)
	}
	if !parsed.OK {
		if parsed.Description != "" {
			return 0, fmt.Errorf("telegram sendMessage: %s", parsed.Description)
		}
		return 0, fmt.Errorf("telegram sendMessage: request failed")
	}
	if len(parsed.Result) == 0 {
		return 0, nil
	}
	var sent sentMessage
	if err := json.Unmarshal(parsed.Result, &sent); err != nil {
		return 0, nil
	}
	return sent.MessageID, nil
}

func (c *Client) AnswerCallbackQuery(ctx context.Context, callbackQueryID, text string) error {
	if strings.TrimSpace(c.token) == "" || strings.TrimSpace(callbackQueryID) == "" {
		return nil
	}
	payload := map[string]any{
		"callback_query_id": callbackQueryID,
	}
	if text != "" {
		payload["text"] = text
	}
	_, err := c.postJSON(ctx, "answerCallbackQuery", payload)
	return err
}

func (c *Client) EditMessageReplyMarkup(ctx context.Context, chatID, messageID int64, replyMarkup any) error {
	if strings.TrimSpace(c.token) == "" || chatID == 0 || messageID == 0 {
		return nil
	}
	payload := map[string]any{
		"chat_id":    chatID,
		"message_id": messageID,
	}
	if replyMarkup == nil {
		payload["reply_markup"] = map[string]any{"inline_keyboard": []any{}}
	} else {
		payload["reply_markup"] = replyMarkup
	}
	_, err := c.postJSON(ctx, "editMessageReplyMarkup", payload)
	return err
}

func (c *Client) postJSON(ctx context.Context, method string, payload map[string]any) ([]byte, error) {
	raw, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint(method), bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")

	res, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()

	body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return nil, err
	}
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return nil, fmt.Errorf("telegram %s: HTTP %d: %s", method, res.StatusCode, strings.TrimSpace(string(body)))
	}

	var parsed apiResponse
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil, fmt.Errorf("telegram %s: decode response: %w", method, err)
	}
	if !parsed.OK {
		if parsed.Description != "" {
			return nil, fmt.Errorf("telegram %s: %s", method, parsed.Description)
		}
		return nil, fmt.Errorf("telegram %s: request failed", method)
	}
	return body, nil
}
