# SEO Setup — Pitomo

**Production URL:** https://pitomo.rpcmesh.com  
**Preferred host:** non-www (`pitomo.rpcmesh.com`)  
**Stack:** Vite + React SPA  
**Date:** 2026-08-27  
**Market:** RU (primary)

### Status matrix

| Area | Status | Notes |
|------|--------|-------|
| Technical SEO in code | ✅ done | robots, sitemap, meta/OG/JSON-LD, prerender `/`, `/privacy`, noindex `/app` `/auth`, favicon |
| Google Search Console | ⬜ владелец | нужен DNS TXT — см. Part A1 |
| GA4 in code | ✅ done | модуль `web/src/analytics/*`, ID `G-ZZHBM0F1VG` — см. **`ANALYTICS_SETUP.md`** |
| GA4 data on prod | ⚠️ после deploy | проверить `collect` + Realtime; `ENV_FRONT` + redeploy |
| Google Ads | ⬜ владелец | после GA4 key events |
| Яндекс Вебмастер / Метрика | ✅ код Метрики готов | счётчик + ID в secrets — см. `ANALYTICS_SETUP.md` |
| Bing Webmaster | ⬜ по желанию | можно импорт из GSC |

### Не сделано агентом

- GSC / Яндекс Вебмастер / Ads / Директ — кабинеты за владельцем
- Consent Mode / cookie-баннер
- Favicon в выдаче Google — подтягивается отдельно, 1–2 недели после индексации
- Metrika counter ID в secrets

**Аналитика:** полная инструкция в **`ANALYTICS_SETUP.md`** (обновляется после web-analytics skill).

**Перед ручными шагами SEO** убедитесь, что после деплоя открываются:

- https://pitomo.rpcmesh.com/robots.txt  
- https://pitomo.rpcmesh.com/sitemap.xml  

---

# Part A — Инструкции для владельца / маркетинга

Делается в кабинетах. Нужен доступ к DNS домена `rpcmesh.com` (или зоне, где живёт `pitomo`).

## A1. Google Search Console (индексация в Google)

1. Откройте [Google Search Console](https://search.google.com/search-console).
2. Нажмите **Добавить ресурс**.
3. Выберите тип **Домен** и введите: `pitomo.rpcmesh.com` (без `https://`).
4. Скопируйте предложенную **TXT-запись** (`google-site-verification=…`).
5. У регистратора DNS добавьте эту TXT-запись для зоны домена → подождите 5–60 минут (иногда до суток).
6. В GSC нажмите **Подтвердить** → статус «Подтверждено».
7. Слева откройте **Файлы Sitemap** → **Добавить новую карту сайта**.
8. Вставьте: `https://pitomo.rpcmesh.com/sitemap.xml` → **Отправить**.
9. Сверху в поле **Проверка URL** вставьте `https://pitomo.rpcmesh.com/` → дождитесь отчёта. Проверьте:
   - HTTP **200**;
   - индексирование **разрешено**;
   - canonical = `https://pitomo.rpcmesh.com/`;
   - в HTML (rendered) виден H1 про цифровой паспорт питомца.
10. Нажмите **Запросить индексирование**.
11. Повторите шаги 9–10 для `https://pitomo.rpcmesh.com/privacy`.
12. `/app` и `/auth` **не** запрашивайте — они закрыты от индекса (`noindex` + robots).
13. **Настройки → Пользователи и разрешения** — добавьте минимум двух владельцев; включите email-уведомления.

Через несколько дней смотрите **Индексирование страниц** и **Эффективность**.  
Индексация не мгновенная: sitemap и запрос ускоряют обнаружение, но не гарантируют позицию.

---

## A2. Google Analytics 4 (измерение)

> **Не путать с Search Console (A1).** GSC — индексация. GA4 — визиты и конверсии.

Подробная инструкция: **`ANALYTICS_SETUP.md`**.

Кратко:

1. Ресурс **Pitomo** уже создан → **Measurement ID:** `G-ZZHBM0F1VG`.
2. ID должен быть в **`ENV_FRONT`** / `.envs/.env.front` → redeploy `pitomo-web`.
3. Тег **не** вставляется вручную в `index.html` — модуль `web/src/analytics/` + SPA listener.
4. После деплоя: DevTools → Network → **`collect`** + GA4 **Отчёты → В реальном времени**.
5. Ключевые события: `sign_up`, `generate_lead` (см. таблицу страниц в `ANALYTICS_SETUP.md`).
6. **Администратор → Связи продуктов → Search Console** — после A1.
7. Internal traffic: IP команды → Testing → Active.

### Частые ошибки

| Симптом | Причина |
|---------|---------|
| `gtag/js` есть, Realtime = 0 | AdBlock или ID не в prod-сборке |
| Смотрю GSC — нет визитов | GSC не показывает трафик; открыть GA4 |
| Серая иконка в Google | favicon ещё не подхвачен (норма для новых сайтов) |

---

## A3. Google Ads (реклама)

Можно запустить кампанию сразу на `https://pitomo.rpcmesh.com/`, но **без GA4 не будет данных о регистрациях и цене лида**.

1. Откройте [Google Ads](https://ads.google.com/) — создайте или войдите в аккаунт.
2. **Инструменты → Связанные аккаунты → Google Analytics 4** — свяжите ресурс из A2.
3. **Цели → Конверсии → Новая конверсия** → источник **Импорт из Google Analytics 4** → выберите key events (`sign_up`, `generate_lead`).
4. Создайте кампанию (Search или Performance Max — по стратегии).
5. Final URL с UTM (только строчные буквы):

```
https://pitomo.rpcmesh.com/?utm_source=google&utm_medium=cpc&utm_campaign=pitomo_launch&utm_content=hero_cta
```

6. Не ставьте UTM на внутренние ссылки сайта (меню, footer).
7. Если будете крутить рекламу на EU/UK — отдельно нужен Consent Mode v2 и баннер согласия.

---

## A4. Яндекс (поиск и аналитика в РФ)

### A4.1. Яндекс Вебмастер

1. Откройте [Яндекс Вебмастер](https://webmaster.yandex.ru/).
2. **Добавить сайт** → `https://pitomo.rpcmesh.com`.
3. Подтвердите права (DNS TXT / meta-тег / HTML-файл). **Не удаляйте** файл/запись подтверждения.
4. Раздел с sitemap → добавьте: `https://pitomo.rpcmesh.com/sitemap.xml`.
5. Проверьте **robots.txt** инструментом Вебмастера (должен быть Allow `/`, Disallow `/app/` и `/auth`).
6. Укажите **регион** сайта, если продукт ориентирован на конкретный регион.
7. Запросите **переобход** главной и `/privacy` (ориентир 3–7 дней, без гарантии попадания в выдачу).
8. После создания Метрики — свяжите счётчик с Вебмастером и включите обход по счётчику.

### A4.2. Яндекс Метрика

1. [Яндекс Метрика](https://metrica.yandex.ru/) → создайте счётчик для `https://pitomo.rpcmesh.com`.
2. Номер счётчика → `VITE_YANDEX_METRIKA_ID` в `ENV_FRONT` (код уже в `web/src/analytics/`).
3. Цели — см. **`ANALYTICS_SETUP.md`** A2.
4. Вебвизор: маскирование полей; не передавайте ПДн в URL.
5. Свяжите Метрику с Вебмастером (шаг A4.1.8).

### A4.3. Яндекс Бизнес (если нужна локальная выдача)

Только при реальном адресе / зоне обслуживания: настоящее название без ключевых слов в имени, телефон, сайт, часы, фото — как на сайте.

### A4.4. Яндекс Директ (если понадобится платная реклама в Яндексе)

Отдельный кабинет Директа; UTM: `utm_source=yandex&utm_medium=cpc&…`. Цели лучше брать из Метрики. В текущем объёме SEO Директ не настраивался.

---

## A5. Bing Webmaster (по желанию)

1. [Bing Webmaster Tools](https://www.bing.com/webmasters/).
2. Добавьте сайт **или** импортируйте подтверждённый ресурс из Google Search Console.
3. Отправьте sitemap: `https://pitomo.rpcmesh.com/sitemap.xml`.

Покрывает Bing и частично видимость в Yahoo / DuckDuckGo.

---

# Part B — Для разработчика

## Что сделано в коде

### Статика (`web/public/`)

| Файл | Назначение |
|------|------------|
| `robots.txt` | Allow `/`, Disallow `/app/` и `/auth`, ссылка на sitemap |
| `sitemap.xml` | `/` и `/privacy`, `lastmod: 2026-08-20` |

### `web/index.html`

Canonical, Open Graph, Twitter Card, JSON-LD `Organization` + `WebSite`, `<link rel="icon" href="/favicon.png">` (64×64).

### Prerender

- `vite-prerender-plugin` + `web/src/prerender.tsx`
- Только маршрут `/`
- **Важно:** `react-dom/server.edge` (не `react-dom/server`) — иначе React 19 вешает `npm run build` / CI после «Prerendered»

### Маршруты и noindex

| URL | Индекс | Как |
|-----|--------|-----|
| `/` | да | prerender + sitemap |
| `/privacy` | да | sitemap + страница |
| `/app/*`, `/auth` | нет | robots + nginx `X-Robots-Tag` + meta noindex |

### Nginx (`web/nginx/default.conf`)

Явные `location = /robots.txt` и `/sitemap.xml`; noindex для `/app`, `/auth`.

### Analytics

**✅ Реализовано** — см. **`ANALYTICS_SETUP.md`**.

| Компонент | Путь |
|-----------|------|
| GA4 + Metrika module | `web/src/analytics/` |
| SPA page_view | `web/src/components/AnalyticsRouterListener.tsx` |
| События | `AuthPage`, `PetNewPage`, `LandingBlocks` |
| Env | `VITE_GA_MEASUREMENT_ID`, `VITE_YANDEX_METRIKA_ID` |
| CSP | `nginx-app/default.conf` |

ID `G-ZZHBM0F1VG` — после деплоя проверять Network **`collect`**, не только `gtag/js`.

## Обслуживание sitemap

Файл: `web/public/sitemap.xml`.

- Меняйте `lastmod` только при существенном изменении контента
- Не добавляйте `/app`, `/auth`, staging, редиректы
- После правки — деплой; при необходимости переотправка sitemap в GSC / Вебмастер

## Post-launch checklist

### День деплоя

- [ ] `/` → 200, HTTPS
- [ ] `/robots.txt`, `/sitemap.xml` → 200, не HTML приложения
- [ ] View Source `/` — H1 в HTML
- [ ] `/privacy` открывается, ссылка в footer
- [ ] `/app`, `/auth` — `noindex`
- [ ] GSC: sitemap отправлен, URL Inspection для `/`
- [ ] Яндекс Вебмастер: сайт + sitemap (если рынок RU)
- [ ] GA4: `collect` в Network + Realtime — **`ANALYTICS_SETUP.md`**
- [ ] Favicon `/favicon.png` → 200 (иконка в SERP может появиться позже)

### Через 1–2 недели

- [ ] GSC → Индексирование страниц — без неожиданных исключений
- [ ] GSC → Эффективность — первые показы/клики
- [ ] `/app/*` не в индексе
- [ ] Яндекс → страницы в поиске

### Через 28+ дней

- [ ] GSC → Core Web Vitals (полевые данные)
- [ ] Organic / paid: качество регистраций

## Deferred (P2)

- [ ] Supporting pages под отдельные интенты
- [ ] Consent Mode при EU/UK трафике
- [ ] IndexNow
- [ ] A/B тесты оффера
- [ ] `/favicon.ico` fallback (сейчас `/favicon.png` 64×64)
