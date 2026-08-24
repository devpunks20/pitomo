# Pitomo

Цифровой паспорт питомца: OCR международных ветеринарных паспортов, Telegram-авторизация, профили питомцев.

## Структура

```
pitomo/
├── backend/          # Go API (chi, JWT, Telegram auth, PostgreSQL)
├── worker/           # Go worker (passport OCR via OpenAI Vision)
├── paddleocr-service/ # Python FastAPI + RapidOCR (CPU OCR microservice)
├── web/              # React + Vite landing
├── nginx-app/        # Internal reverse proxy (pitomo.rpcmesh.com)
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

5. Откройте https://pitomo.rpcmesh.com (через shared nginx-proxy) или локально через edge.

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

CI/CD (`.github/workflows/deploy.yml`) при изменениях в `worker/**`, `paddleocr-service/**`, `docker-compose.deploy.yml` или `deploy.yml`:
- собирает и пушит `pitomo-paddleocr` в Docker Hub;
- подтягивает `ollama/ollama:latest` (без сборки);
- поднимает `pitomo-ollama` и `pitomo-paddleocr` перед `pitomo-worker`;
- после healthcheck загружает модель `qwen2.5vl:3b`, если её ещё нет в volume.

## Ollama (локальный OCR)

Сервис `pitomo-ollama` — отдельный контейнер Ollama в сети `shared-web` (production) или `ci_default` (dev). Worker обращается к нему по DNS-имени сервиса, не через localhost.

| Параметр | Значение |
|----------|----------|
| Service | `pitomo-ollama` |
| Container | `pitomo_ollama` |
| Base URL (по умолчанию) | `http://pitomo-ollama:11434` |
| Модель по умолчанию | `qwen2.5vl:3b` |
| Ресурсы (compose) | 10 GB RAM, 6 CPU |
| Volume | `.docker-volumes/ollama` → `/root/.ollama` |

### Первый запуск: загрузка модели

После старта контейнера один раз скачайте vision-модель:

```bash
docker exec pitomo_ollama ollama pull qwen2.5vl:3b
```

Проверка:

```bash
docker exec pitomo_ollama ollama list
curl -s http://pitomo-ollama:11434/api/tags
```

### Настройки в админке

1. Откройте **Настройки ИИ / OCR** в admin-панели.
2. Включите провайдер **Ollama**.
3. Убедитесь, что **Базовый URL** = `http://pitomo-ollama:11434` (дефолт после миграции 017).
4. Укажите модель `qwen2.5vl:3b` (или другую vision-модель, уже загруженную в Ollama).
5. Сохраните — worker подхватит настройки при следующей задаче OCR.

Для локальной разработки без Docker-сервиса укажите `http://localhost:11434`.

## PaddleOCR / RapidOCR (локальный OCR)

Сервис `pitomo-paddleocr` — CPU-only OCR через RapidOCR (ONNX Runtime). Легче полного PaddlePaddle; подходит для RP01 без GPU.

| Параметр | Значение |
|----------|----------|
| Service | `pitomo-paddleocr` |
| Container | `pitomo_paddleocr` |
| Base URL (по умолчанию) | `http://pitomo-paddleocr:8080` |
| Ресурсы (compose) | 3 GB RAM, 3 CPU |
| Volume | `.docker-volumes/paddleocr` → `/data` (кэш моделей) |

ONNX-модели загружаются при **сборке образа** и кэшируются в volume (`HOME=/data`).

### API

```bash
# Health
curl http://pitomo-paddleocr:8080/health

# OCR (multipart)
curl -F "file=@passport.jpg" http://pitomo-paddleocr:8080/ocr
```

Ответ: `{ "text": "...", "blocks": [{ "text", "confidence", "box" }], "language": null }`.

### Настройки в админке

1. Откройте **Настройки ИИ / OCR**.
2. Включите провайдер **PaddleOCR / RapidOCR**.
3. Убедитесь, что **Базовый URL** = `http://pitomo-paddleocr:8080` (дефолт после миграции 018).
4. Сохраните — worker отправит изображение в сервис и положит распознанный текст в `raw_notes`.

Подробнее: `paddleocr-service/README.md`.

## Контейнеры

| Service | Container |
|---------|-----------|
| pitomo-api | pitomo_api |
| pitomo-web | pitomo_web |
| pitomo-worker | pitomo_worker |
| pitomo-nginx | pitomo_nginx |
| pitomo-ollama | pitomo_ollama |
| pitomo-paddleocr | pitomo_paddleocr |
| db | pitomo_db |
