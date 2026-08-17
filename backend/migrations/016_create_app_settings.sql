-- +goose Up
CREATE TABLE IF NOT EXISTS app_settings (
    key        TEXT PRIMARY KEY,
    value      JSONB NOT NULL DEFAULT '{}',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE app_settings IS 'Application-wide key/value settings stored as JSON.';

INSERT INTO app_settings (key, value)
VALUES (
    'ocr',
    '{
        "active_provider": "openai",
        "openai": {"enabled": true, "api_key": "", "model": "gpt-4o-mini"},
        "ollama": {"enabled": false, "base_url": "http://pitomo-ollama:11434", "model": "qwen2.5vl:3b"},
        "paddleocr": {"enabled": false}
    }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- +goose Down
DROP TABLE IF EXISTS app_settings;
