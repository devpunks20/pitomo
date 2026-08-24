# Analytics Setup — Pitomo

**Production URL:** https://pitomo.rpcmesh.com  
**Date:** 2026-08-21  
**Market:** RU (primary)

### Status matrix

| Area | Status | Notes |
|------|--------|-------|
| GA4 code in web | ✅ done | `web/src/analytics/*`, SPA page_view |
| Metrika code in web | ✅ done | same module; Webvisor on |
| CSP for tags | ✅ done | `nginx-app/default.conf` |
| IDs in deploy secrets | ⬜ владелец | добавить в `ENV_FRONT` / `.env.front` |
| GA4 property created | ⬜ владелец | нужен `G-…` |
| Metrika counter created | ⬜ владелец | нужен номер счётчика |
| GA4 ↔ GSC linked | ⬜ владелец | после создания GA4 |
| Metrika ↔ Webmaster | ⬜ владелец | после счётчика |
| Google Ads conversions | ⬜ владелец | после GA4 key events |
| Yandex Direct goals | ⬜ опционально | после целей Метрики |

### Не сделано агентом

- Счётчики в кабинетах Google / Яндекс **не создавались**
- Реальные ID **не прописаны** в секретах (пустые env = теги не грузятся)
- Consent Mode / cookie-баннер не внедрялись

Пока ID пустые, сайт работает как раньше; после заполнения ID нужен **rebuild** `pitomo-web`.

---

# Part A — Инструкции для владельца

## A1. Google Analytics 4

1. Откройте [Google Analytics](https://analytics.google.com/).
2. **Администратор → Создать ресурс** → название `Pitomo Production`.
3. Часовой пояс: Moscow, валюта: RUB.
4. Платформа **Веб** → URL `https://pitomo.rpcmesh.com`.
5. Скопируйте **Measurement ID** (`G-XXXXXXXXXX`).
6. Передайте ID разработчику **или** добавьте в GitHub secret `ENV_FRONT` / файл `.envs/.env.front`:

```bash
VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX
```

7. После деплоя web: откройте сайт → в GA4 **Отчёты → В реальном времени** — должен появиться визит.
8. Перейдите по страницам (`/`, `/privacy`, `/auth`) — в SPA должны уходить отдельные просмотры.
9. **Администратор → События** — отметьте как ключевые (когда появятся):
   - `sign_up` — успешный вход через Telegram;
   - `generate_lead` — создание питомца;
   - `cta_click` — можно не делать ключевым.
10. **Администратор → Связи продуктов → Search Console** — свяжите GSC.
11. Internal traffic: IP команды → Testing → Active.

## A2. Яндекс Метрика

1. Откройте [Яндекс Метрику](https://metrica.yandex.ru/).
2. **Добавить счётчик** → адрес `https://pitomo.rpcmesh.com`.
3. Скопируйте **номер счётчика** (только цифры).
4. Добавьте в тот же `.env.front` / `ENV_FRONT`:

```bash
VITE_YANDEX_METRIKA_ID=12345678
```

5. После деплоя: откройте сайт → в Метрике должны появиться онлайн-визиты.
6. **Настройки → Цели → Добавить цель** → тип **JavaScript-событие**:
   | Идентификатор цели | Когда |
   |--------------------|--------|
   | `sign_up` | успешный Telegram-вход |
   | `generate_lead` | создан питомец |
   | `cta_click` | клик CTA на лендинге |
7. Вебвизор: включён в коде; в кабинете проверьте маскирование полей.
8. [Яндекс Вебмастер](https://webmaster.yandex.ru/) → свяжите счётчик с сайтом; при желании включите обход по счётчику.

## A3. Google Ads (после GA4)

1. [Google Ads](https://ads.google.com/) → **Инструменты → Связанные аккаунты → Google Analytics 4**.
2. **Цели → Конверсии** → импорт из GA4 (`sign_up`, `generate_lead`).
3. Final URL с UTM:

```
https://pitomo.rpcmesh.com/?utm_source=google&utm_medium=cpc&utm_campaign=pitomo_launch
```

## A4. Яндекс Директ (опционально)

Свяжите кампанию с целями Метрики (`sign_up`, `generate_lead`).  
UTM: `utm_source=yandex&utm_medium=cpc&…`.

---

# Part B — Для разработчика

## Код

| Путь | Назначение |
|------|------------|
| `web/src/analytics/` | config, ga4, metrika, public API |
| `web/src/components/AnalyticsRouterListener.tsx` | init + SPA page_view |
| `web/src/App.tsx` | listener внутри `BrowserRouter` |
| `web/src/pages/AuthPage.tsx` | `sign_up` |
| `web/src/pages/dashboard/PetNewPage.tsx` | `generate_lead` |
| `web/src/components/LandingBlocks.tsx` | `cta_click` |
| `nginx-app/default.conf` | CSP allowlist Google + Yandex |
| `.envs/.env.front.example` | шаблон переменных |

## Env

```bash
VITE_GA_MEASUREMENT_ID=   # G-… or empty
VITE_YANDEX_METRIKA_ID=   # digits or empty
```

Сборка Docker подхватывает `.env.front` (секрет `ENV_FRONT` в CI). После смены ID — пересобрать `pitomo-web`.

## Поведение

- Пустой ID → соответствующий тег **не** загружается, ошибок нет.
- `send_page_view: false` у GA4 + явный page_view на каждом route change.
- Metrika: `hit` на каждый route change; `reachGoal` для тех же имён, что GA4 events.

## Проверка

```bash
cd web && npm run build   # должен завершиться с EXIT 0
```

Локально с ID: в `.env` / `.env.local` задать переменные, `npm run dev`, смотреть Network (`gtag/js`, `mc.yandex.ru`) и Realtime / онлайн.

Без ID: приложение стартует как раньше.

## Privacy

В `/privacy` добавлено упоминание веб-аналитики.

## Связь с SEO

Аналитика **не** поднимает позиции в поиске. Нужна для измерения трафика и конверсий (в т.ч. Ads/Direct).  
См. также `SEO_SETUP.md`.
