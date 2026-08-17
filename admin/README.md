# Pitomo Admin CMS

Operator console for Pitomo. Separate Vite SPA (`base: /admin/`), Telegram auth + `users.is_admin` gate.

## Dev

```bash
cd admin
cp .env.example .env   # optional
npm install
npm run dev            # http://localhost:5174/admin/
```

Proxy (see `vite.config.ts`):

- `/admin/api` → backend (default `http://127.0.0.1:8082`)
- `/api` → product auth (`/api/auth/tg/*`, refresh); set `VITE_PROXY_STRIP_API=1` when hitting API directly

## Build

```bash
npm run build   # tsc -b && vite build
```

## Auth

- Same localStorage keys as product: `pitomo_access_token`, `pitomo_refresh_token`, `pitomo-user`
- Login UI: Telegram deeplink/QR → product `/api/auth/tg/*`
- Gate: `GET /admin/api/auth/me` — 401 → login, 403 → DeniedPage

## Docker

`Dockerfile` multi-stage → nginx alpine. Service `pitomo-admin` + nginx `/admin/` locations.

## Smoke

```bash
./scripts/smoke-admin.sh
ADMIN_TOKEN='…' ./scripts/smoke-admin.sh
```
