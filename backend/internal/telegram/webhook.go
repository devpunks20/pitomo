package telegram

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const defaultAPIBase = "https://api.telegram.org/bot"

type Client struct {
	token   string
	apiBase string
	http    *http.Client
}

func NewClient(token string) *Client {
	return &Client{
		token:   token,
		apiBase: defaultAPIBase,
		http: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

func (c *Client) endpoint(method string) string {
	return c.apiBase + c.token + "/" + method
}

type apiResponse struct {
	OK          bool            `json:"ok"`
	Description string          `json:"description"`
	Result      json.RawMessage `json:"result"`
}

type sentMessage struct {
	MessageID int64 `json:"message_id"`
}

func (c *Client) DeleteWebhook(ctx context.Context, dropPendingUpdates bool) error {
	form := url.Values{}
	if dropPendingUpdates {
		form.Set("drop_pending_updates", "true")
	}
	return c.postForm(ctx, "deleteWebhook", form)
}

func (c *Client) SetWebhook(ctx context.Context, webhookURL, secretToken string) error {
	form := url.Values{}
	form.Set("url", webhookURL)
	if secretToken != "" {
		form.Set("secret_token", secretToken)
	}
	form.Set("drop_pending_updates", "false")
	return c.postForm(ctx, "setWebhook", form)
}

func (c *Client) postForm(ctx context.Context, method string, form url.Values) error {
	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		c.endpoint(method),
		strings.NewReader(form.Encode()),
	)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	res, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()

	body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return err
	}
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return fmt.Errorf("telegram %s: HTTP %d: %s", method, res.StatusCode, strings.TrimSpace(string(body)))
	}

	var parsed apiResponse
	if err := json.Unmarshal(body, &parsed); err != nil {
		return fmt.Errorf("telegram %s: decode response: %w", method, err)
	}
	if !parsed.OK {
		if parsed.Description != "" {
			return fmt.Errorf("telegram %s: %s", method, parsed.Description)
		}
		return fmt.Errorf("telegram %s: request failed", method)
	}
	return nil
}

// SyncWebhook removes the current webhook and registers a fresh one.
func SyncWebhook(ctx context.Context, token, publicBaseURL, secret string) (webhookURL string, err error) {
	token = strings.TrimSpace(token)
	if token == "" {
		return "", nil
	}

	base := strings.TrimRight(strings.TrimSpace(publicBaseURL), "/")
	if base == "" {
		return "", fmt.Errorf("PUBLIC_BASE_URL is required to register Telegram webhook")
	}
	secret = strings.TrimSpace(secret)
	if secret == "" {
		return "", fmt.Errorf("TELEGRAM_WEBHOOK_SECRET is required to register Telegram webhook")
	}

	webhookURL = base + "/api/tg/webhook"
	client := NewClient(token)

	if err := client.DeleteWebhook(ctx, false); err != nil {
		return "", fmt.Errorf("delete webhook: %w", err)
	}
	if err := client.SetWebhook(ctx, webhookURL, secret); err != nil {
		return "", fmt.Errorf("set webhook: %w", err)
	}
	return webhookURL, nil
}
