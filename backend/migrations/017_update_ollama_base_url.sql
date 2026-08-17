-- +goose Up
-- Migrate legacy localhost default to Docker service name on shared-web.
UPDATE app_settings
SET value = jsonb_set(value, '{ollama,base_url}', '"http://pitomo-ollama:11434"'),
    updated_at = NOW()
WHERE key = 'ocr'
  AND value->'ollama'->>'base_url' = 'http://localhost:11434';

-- +goose Down
UPDATE app_settings
SET value = jsonb_set(value, '{ollama,base_url}', '"http://localhost:11434"'),
    updated_at = NOW()
WHERE key = 'ocr'
  AND value->'ollama'->>'base_url' = 'http://pitomo-ollama:11434';
