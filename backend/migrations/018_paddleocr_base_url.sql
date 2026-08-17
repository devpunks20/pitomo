-- +goose Up
-- Ensure paddleocr base_url default for Docker internal DNS on shared-web.
UPDATE app_settings
SET value = jsonb_set(
        value,
        '{paddleocr,base_url}',
        '"http://pitomo-paddleocr:8080"',
        true
    ),
    updated_at = NOW()
WHERE key = 'ocr'
  AND (
    value->'paddleocr'->>'base_url' IS NULL
    OR value->'paddleocr'->>'base_url' = ''
  );

-- +goose Down
UPDATE app_settings
SET value = value #- '{paddleocr,base_url}',
    updated_at = NOW()
WHERE key = 'ocr'
  AND value->'paddleocr'->>'base_url' = 'http://pitomo-paddleocr:8080';
