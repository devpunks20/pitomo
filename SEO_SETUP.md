# SEO Setup — Pitomo

**Production URL:** https://pitomo.go-rshok.ru  
**Preferred host:** non-www (`pitomo.go-rshok.ru`)  
**Stack:** Vite + React SPA  
**Date:** 2026-08-20  
**Market:** RU (primary)

### Status matrix

| Area | Status | Notes |
|------|--------|-------|
| Technical SEO in code | ✅ done | robots, sitemap, meta/OG/JSON-LD, prerender `/`, `/privacy`, noindex `/app` `/auth` |
| Google Search Console | ⬜ владелец | нужен DNS TXT |
| GA4 tag in code | ✅ код готов | нужны ID в `ENV_FRONT` — см. `ANALYTICS_SETUP.md` |
| Google Ads | ⬜ владелец | после GA4 |
| Яндекс Вебмастер / Метрика | ✅ код Метрики готов | счётчик + ID в secrets — см. `ANALYTICS_SETUP.md` |
| Bing Webmaster | ⬜ по желанию | можно импорт из GSC |

### Не сделано агентом

- Google / Яндекс **кабинеты** и реальные ID счётчиков — за владельцем (`ANALYTICS_SETUP.md`)
- Consent Mode / cookie-баннер не внедрялись
- Кабинеты GSC / Ads / Яндекс Вебмастер (индексация) — по `SEO_SETUP.md` Part A

Пока ID пустые, теги на проде не загружаются (безопасный no-op).

**Перед ручными шагами SEO** убедитесь, что после деплоя открываются:

- https://pitomo.go-rshok.ru/robots.txt  
- https://pitomo.go-rshok.ru/sitemap.xml  

---

# Part A — Инструкции для владельца / маркетинга

Делается в кабинетах. Нужен доступ к DNS домена `go-rshok.ru` (или зоне, где живёт `pitomo`).

## A1. Google Search Console (индексация в Google)

1. Откройте [Google Search Console](https://search.google.com/search-console).
2. Нажмите **Добавить ресурс**.
3. Выберите тип **Домен** и введите: `pitomo.go-rshok.ru` (без `https://`).
4. Скопируйте предложенную **TXT-запись** (`google-site-verification=…`).
5. У регистратора DNS добавьте эту TXT-запись для зоны домена → подождите 5–60 минут (иногда до суток).
6. В GSC нажмите **Подтвердить** → статус «Подтверждено».
7. Слева откройте **Файлы Sitemap** → **Добавить новую карту сайта**.
8. Вставьте: `https://pitomo.go-rshok.ru/sitemap.xml` → **Отправить**.
9. Сверху в поле **Проверка URL** вставьте `https://pitomo.go-rshok.ru/` → дождитесь отчёта. Проверьте:
   - HTTP **200**;
   - индексирование **разрешено**;
   - canonical = `https://pitomo.go-rshok.ru/`;
   - в HTML (rendered) виден H1 про цифровой паспорт питомца.
10. Нажмите **Запросить индексирование**.
11. Повторите шаги 9–10 для `https://pitomo.go-rshok.ru/privacy`.
12. `/app` и `/auth` **не** запрашивайте — они закрыты от индекса (`noindex` + robots).
13. **Настройки → Пользователи и разрешения** — добавьте минимум двух владельцев; включите email-уведомления.

Через несколько дней смотрите **Индексирование страниц** и **Эффективность**.  
Индексация не мгновенная: sitemap и запрос ускоряют обнаружение, но не гарантируют позицию.

---

## A2. Google Analytics 4 (измерение)

Без этого Google Ads не покажет нормальные конверсии.

1. Откройте [Google Analytics](https://analytics.google.com/) → **Администратор** → **Создать ресурс**.
2. Название: `Pitomo Production`.
3. Часовой пояс: `(GMT+03:00) Moscow`, валюта: `RUB`.
4. Платформа **Веб** → URL: `https://pitomo.go-rshok.ru`.
5. Скопируйте **Measurement ID** вида `G-XXXXXXXXXX`.
6. Передайте ID разработчику (вставка в `web/index.html` + деплой) **или** попросите агента вставить тег.
7. После деплоя: откройте сайт → в GA4 **Отчёты → В реальном времени** — должен появиться визит.
8. Для SPA позже нужно слать `page_view` при переходах React Router (сейчас тега нет — задача на следующий этап).
9. Когда события появятся в коде — отметьте как **ключевые события**:
   - успешный вход через Telegram (`sign_up`);
   - создание первого питомца (`generate_lead`).
10. **Администратор → Связи продуктов → Search Console** — свяжите с GSC из A1.
11. Internal traffic: IP команды → Testing → затем Active.  
12. Не передавайте email / телефон / ФИО в аналитику.

Пример тега (после получения `G-…`), в `<head>`:

```html
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX');
</script>
```

Один способ учёта: **либо** этот gtag, **либо** GTM — не оба с дублем page_view.

---

## A3. Google Ads (реклама)

Можно запустить кампанию сразу на `https://pitomo.go-rshok.ru/`, но **без GA4 не будет данных о регистрациях и цене лида**.

1. Откройте [Google Ads](https://ads.google.com/) — создайте или войдите в аккаунт.
2. **Инструменты → Связанные аккаунты → Google Analytics 4** — свяжите ресурс из A2.
3. **Цели → Конверсии → Новая конверсия** → источник **Импорт из Google Analytics 4** → выберите key events (`sign_up`, `generate_lead`).
4. Создайте кампанию (Search или Performance Max — по стратегии).
5. Final URL с UTM (только строчные буквы):

```
https://pitomo.go-rshok.ru/?utm_source=google&utm_medium=cpc&utm_campaign=pitomo_launch&utm_content=hero_cta
```

6. Не ставьте UTM на внутренние ссылки сайта (меню, footer).
7. Если будете крутить рекламу на EU/UK — отдельно нужен Consent Mode v2 и баннер согласия.

---

## A4. Яндекс (поиск и аналитика в РФ)

### A4.1. Яндекс Вебмастер

1. Откройте [Яндекс Вебмастер](https://webmaster.yandex.ru/).
2. **Добавить сайт** → `https://pitomo.go-rshok.ru`.
3. Подтвердите права (DNS TXT / meta-тег / HTML-файл). **Не удаляйте** файл/запись подтверждения.
4. Раздел с sitemap → добавьте: `https://pitomo.go-rshok.ru/sitemap.xml`.
5. Проверьте **robots.txt** инструментом Вебмастера (должен быть Allow `/`, Disallow `/app/` и `/auth`).
6. Укажите **регион** сайта, если продукт ориентирован на конкретный регион.
7. Запросите **переобход** главной и `/privacy` (ориентир 3–7 дней, без гарантии попадания в выдачу).
8. После создания Метрики — свяжите счётчик с Вебмастером и включите обход по счётчику.

### A4.2. Яндекс Метрика

1. [Яндекс Метрика](https://metrica.yandex.ru/) → создайте счётчик для `https://pitomo.go-rshok.ru`.
2. Установите код счётчика на сайт (через разработчика / агента) — без дублей с GA4/GTM, если не задумано.
3. Цели (минимум):
   - клик «Попробовать» / переход на `/auth`;
   - успешный вход (если можно отличить);
   - добавление питомца.
4. Вебвизор: включите маскирование полей; не передавайте ПДн в URL и параметры визита.
5. Свяжите Метрику с Вебмастером (шаг A4.1.8).

### A4.3. Яндекс Бизнес (если нужна локальная выдача)

Только при реальном адресе / зоне обслуживания: настоящее название без ключевых слов в имени, телефон, сайт, часы, фото — как на сайте.

### A4.4. Яндекс Директ (если понадобится платная реклама в Яндексе)

Отдельный кабинет Директа; UTM: `utm_source=yandex&utm_medium=cpc&…`. Цели лучше брать из Метрики. В текущем объёме SEO Директ не настраивался.

---

## A5. Bing Webmaster (по желанию)

1. [Bing Webmaster Tools](https://www.bing.com/webmasters/).
2. Добавьте сайт **или** импортируйте подтверждённый ресурс из Google Search Console.
3. Отправьте sitemap: `https://pitomo.go-rshok.ru/sitemap.xml`.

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

Canonical, Open Graph, Twitter Card, JSON-LD `Organization` + `WebSite`.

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

**Deferred** — тег не установлен. После получения `G-…` / счётчика Метрики: вставить в `index.html` (или GTM), SPA `page_view`, события CTA/login/pet.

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
- [ ] GA4 Realtime / Метрика — только после установки тегов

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
- [ ] GA4 + Метрика в коде + Consent Mode при необходимости
- [ ] IndexNow
- [ ] A/B тесты оффера
