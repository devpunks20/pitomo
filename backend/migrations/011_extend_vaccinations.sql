-- +goose Up
ALTER TABLE vaccinations ADD COLUMN IF NOT EXISTS product_name TEXT NOT NULL DEFAULT '';
ALTER TABLE vaccinations ADD COLUMN IF NOT EXISTS next_due_at DATE NULL;
ALTER TABLE vaccinations ADD COLUMN IF NOT EXISTS dose TEXT NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE vaccinations DROP COLUMN IF EXISTS dose;
ALTER TABLE vaccinations DROP COLUMN IF EXISTS next_due_at;
ALTER TABLE vaccinations DROP COLUMN IF EXISTS product_name;
