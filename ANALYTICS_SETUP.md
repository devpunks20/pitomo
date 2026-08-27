# Analytics Setup — Pitomo

**Production URL:** https://pitomo.rpcmesh.com  
**Date:** 2026-08-27 (обновлено после фикса gtag)  
**Market:** RU (primary)

### Status matrix

| Area | Status | Notes |
|------|--------|-------|
| GA4 code in web | ✅ done | `web/src/analytics/*`, SPA `page_view`, gtag stub `arguments` |
| Metrika code in web | ✅ done | same module; Webvisor on |
| CSP for tags | ✅ done | `nginx-app/default.conf` |
| GA4 property created | ✅ владелец | `G-ZZHBM0F1VG`, поток `https://pitomo.rpcmesh.com` |
| IDs in deploy secrets | ⚠️ частично | в `.envs/.env.front` локально; **нужен `ENV_FRONT` в CI** + redeploy после смены |
| Metrika counter created | ⬜ владелец | нужен номер счётчика в `VITE_YANDEX_METRIKA_ID` |
| GA4 ↔ GSC linked | ⬜ владелец | после GSC |
| Metrika ↔ Webmaster | ⬜ владелец | после счётчика |
| Google Ads conversions | ⬜ владелец | после key events в GA4 |
| Yandex Direct goals | ⬜ опционально | после целей Метрики |

### Не сделано агентом

- Счётчик **Яндекс Метрики** в кабинете не создавался
- Consent Mode / cookie-баннер не внедрялись
- Связи GSC / Ads / Вебмастер — за владельцем

После смены ID в `ENV_FRONT` нужен **rebuild + redeploy** `pitomo-web` (ID вшивается при сборке Vite).

---

# Part A — Инструкции для владельца

> **Search Console ≠ Analytics.** Индексация и клики из поиска — в GSC. Визиты и конверсии — здесь, в **GA4 → В реальном времени**.

## A1. Google Analytics 4

1. Откройте [Google Analytics](https://analytics.google.com/).
2. Ресурс **Pitomo** → поток **Веб** → URL `https://pitomo.rpcmesh.com`.
3. **Measurement ID:** `G-ZZHBM0F1VG` (уже создан).
4. Убедитесь, что ID прописан в GitHub secret **`ENV_FRONT`** (не только локально):

```bash
VITE_GA_MEASUREMENT_ID=G-ZZHBM0F1VG
```

5. После деплоя web: откройте сайт в **инкognito без AdBlock**.
6. DevTools → Network → фильтр **`collect`** — должен быть запрос к `google-analytics.com/g/collect`.
7. GA4 → **Отчёты → В реальном времени** — визит через 10–30 сек.
8. Перейдите по страницам — отдельные просмотры в SPA:

| URL | События |
|-----|---------|
| `/` | `page_view`, `cta_click` |
| `/privacy` | `page_view` |
| `/auth` | `page_view`, `sign_up` (после входа) |
| `/app/*` | `page_view` |
| `/app/pets/new` | `page_view`, `generate_lead` (после создания питомца) |

9. **Администратор → События** — отметьте ключевые (когда появятся данные):
   - `sign_up` — успешный вход через Telegram;
   - `generate_lead` — создание питомца;
   - `cta_click` — можно не делать ключевым.
10. **Администратор → Связи продуктов → Search Console** — свяжите GSC.
11. Internal traffic: IP команды → Testing → Active.

### Если «Нет данных», но `gtag/js` грузится

- AdBlock / Brave / uBlock блокирует **`collect`** (частый случай)
- ID не попал в prod-сборку → проверить `ENV_FRONT` и redeploy
- Смотрите **GA4 Realtime**, не Search Console

## A2. Яндекс Метрика

1. Откройте [Яндекс Метрику](https://metrica.yandex.ru/).
2. **Добавить счётчик** → адрес `https://pitomo.rpcmesh.com`.
3. Скопируйте **номер счётчика** (только цифры).
4. Добавьте в `.env.front` / `ENV_FRONT`:

```bash
VITE_YANDEX_METRIKA_ID=12345678
```

5. После деплоя: онлайн-визиты в Метрике.
6. **Настройки → Цели → JavaScript-событие:**

| Идентификатор | Когда |
|---------------|--------|
| `sign_up` | успешный Telegram-вход |
| `generate_lead` | создан питомец |
| `cta_click` | клик CTA на лендинге |

7. Вебвизор: включён в коде; проверьте маскирование полей.
8. [Яндекс Вебмастер](https://webmaster.yandex.ru/) → свяжите счётчик.

## A3. Google Ads (после GA4)

1. [Google Ads](https://ads.google.com/) → **Инструменты → Связанные аккаунты → Google Analytics 4**.
2. **Цели → Конверсии** → импорт из GA4 (`sign_up`, `generate_lead`).
3. Final URL с UTM:

```
https://pitomo.rpcmesh.com/?utm_source=google&utm_medium=cpc&utm_campaign=pitomo_launch
```

## A4. Яндекс Директ (опционально)

Свяжите кампанию с целями Метрики. UTM: `utm_source=yandex&utm_medium=cpc&…`.

---

# Part B — Для разработчика

## Код

| Путь | Назначение |
|------|------------|
| `web/src/analytics/` | config, ga4, metrika, public API |
| `web/src/analytics/ga4.ts` | gtag loader, **`arguments` stub**, explicit `page_view` event |
| `web/src/components/AnalyticsRouterListener.tsx` | init + SPA page_view |
| `web/src/App.tsx` | listener внутри `BrowserRouter` |
| `web/src/pages/AuthPage.tsx` | `sign_up` |
| `web/src/pages/dashboard/PetNewPage.tsx` | `generate_lead` |
| `web/src/components/LandingBlocks.tsx` | `cta_click` |
| `nginx-app/default.conf` | CSP allowlist Google + Yandex |
| `.envs/.env.front.example` | шаблон переменных |

## Env

```bash
VITE_GA_MEASUREMENT_ID=G-ZZHBM0F1VG   # or empty = disabled
VITE_YANDEX_METRIKA_ID=               # digits or empty
```

Docker/CI: `web/Dockerfile` делает `source /tmp/.env.front` перед `npm run build`.  
Локально: `set -a && . .envs/.env.front && set +a && cd web && npm run build`.

## Поведение GA4

- Пустой ID → тег **не** загружается.
- Stub: `window.gtag = function(){ dataLayer.push(arguments); }` — **обязательно** `arguments`, не `...args`.
- `send_page_view: false` + `gtag('event', 'page_view', { page_path, page_location, page_title })` на каждый route change.
- Первый pageview может ждать `script.onload` (очередь `pendingPageView`).
- Metrika: `hit` на route change; `reachGoal` для тех же имён событий.

## Проверка

```bash
set -a && . .envs/.env.front && set +a
cd web && npm run build   # EXIT 0
```

В браузере (без блокировщиков):

1. Network → `gtag/js?id=G-ZZHBM0F1VG`
2. Network → **`/g/collect`** (обязательно)
3. GA4 Realtime — активный пользователь

Без ID: приложение стартует без ошибок.

## Privacy

В `/privacy` упомянута веб-аналитика (GA4 / Метрика).

## Связь с SEO

Аналитика **не** влияет на позиции и **не** управляет favicon в выдаче.  
После изменений аналитики обновляйте строку GA4 в **`SEO_SETUP.md`**.  
Подробнее по индексации — `SEO_SETUP.md`.
