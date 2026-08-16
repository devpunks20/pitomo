# syntax=docker/dockerfile:1.4
FROM golang:1.23-bookworm AS build
WORKDIR /src
COPY backend/go.mod backend/go.sum* ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 GOOS=linux go build -o /pitomo-api ./cmd/api

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 app \
    && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin app
WORKDIR /app
COPY --from=build /pitomo-api /usr/local/bin/pitomo-api
COPY backend/migrations ./migrations
COPY backend/assets ./assets
COPY backend/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
COPY --from=api_env .env.api /app/.env.runtime
RUN chmod 0444 /app/.env.runtime
ENV MIGRATIONS_DIR=/app/migrations
ENV PITOMO_LOGO_PATH=/app/assets/logo.png
USER app
EXPOSE 8082
HEALTHCHECK --interval=15s --timeout=5s --retries=5 --start-period=20s \
  CMD curl -f http://127.0.0.1:8082/health || exit 1
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["pitomo-api"]
