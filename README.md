# Pitomo

Цифровой паспорт питомца: OCR международных ветеринарных паспортов, Telegram-авторизация, профили питомцев.

## Структура

```
pitomo/
├── backend/          # Go API (chi, JWT, Telegram auth, PostgreSQL)
├── worker/           # Go worker (passport OCR via OpenAI Vision)
├── web/              # React + Vite landing
├── nginx-app/        # Internal reverse proxy (pitomo.go-rshok.ru)
├── .envs/            # Environment files
├── scripts/          # init-envs.sh
└── .docker-volumes/  # Bind mounts (uploads, passport_scans, postgres)
```

## Быстрый старт (dev)

1. Убедитесь, что существует Docker-сеть `ci_default` (общая edge-сеть).

2. Инициализируйте env-файлы (если нужно пересоздать из examples):

```bash
./scripts/init-envs.sh
```

3. Запустите Postgres:

```bash
docker compose -f docker-compose.db.yml up -d
```

4. Соберите и запустите приложение:

```bash
docker compose up -d --build
```

5. Откройте https://pitomo.go-rshok.ru (через shared nginx-proxy) или локально через edge.

## Локальная разработка frontend

```bash
cd web
npm install
npm run dev
```

## Локальная разработка backend

```bash
cd backend
go mod tidy
go run ./cmd/api
```

## API endpoints (scaffold)

| Path | Описание |
|------|----------|
| `GET /health` | Healthcheck |
| `POST /auth/tg/start` | Начать Telegram login |
| `GET /auth/tg/status?token=` | Poll статуса login |
| `POST /auth/tg/lab-confirm` | Dev-only подтверждение (AUTH_LAB_CONFIRM=1) |
| `POST /auth/refresh` | Обновление JWT |
| `POST /tg/webhook` | Telegram webhook |
| `GET/POST/PUT/DELETE /pets` | CRUD питомцев (JWT) |
| `POST /internal/scans/*` | Worker API (X-Internal-Token, blocked by nginx) |

## Production deploy

```bash
docker compose -f docker-compose.db.yml up -d
DOCKERHUB_USERNAME=you IMAGE_TAG=latest docker compose -f docker-compose.deploy.yml pull
DOCKERHUB_USERNAME=you IMAGE_TAG=latest docker compose -f docker-compose.deploy.yml up -d
```

## Контейнеры

| Service | Container |
|---------|-----------|
| pitomo-api | pitomo_api |
| pitomo-web | pitomo_web |
| pitomo-worker | pitomo_worker |
| pitomo-nginx | pitomo_nginx |
| db | pitomo_db |
