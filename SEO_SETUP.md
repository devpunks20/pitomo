# SEO Setup — Pitomo

Документ описывает техническое SEO, внедрённое в проект, и ручные шаги после деплоя.

**Production-домен:** https://pitomo.go-rshok.ru

---

## 1. Изменения в коде

### Статические файлы (`web/public/`)

| Файл | Назначение |
|------|------------|
| `robots.txt` | Allow `/`, Disallow `/app/` и `/auth`, ссылка на sitemap |
| `sitemap.xml` | Canonical URL: `/` и `/privacy` с `lastmod` |

### `web/index.html`

- Self-referencing canonical
- Open Graph: `title`, `description`, `url`, `type`, `image`, `locale`
- Twitter Card: `summary_large_image`
- JSON-LD: `Organization` + `WebSite` (schema.org)

### Prerender лендинга (build time)

- Плагин: `vite-prerender-plugin`
- Скрипт: `web/src/prerender.tsx` — SSR главной через `renderToString`
- Маршрут prerender: только `/`
- Результат: `dist/index.html` содержит H1 и контент лендинга в HTML

### Новые/изменённые React-компоненты

| Файл | Изменение |
|------|-----------|
| `web/src/pages/PrivacyPage.tsx` | Страница политики конфиденциальности (RU) |
| `web/src/components/SeoHead.tsx` | Обёртка над `react-helmet-async` |
| `web/src/seo/site.ts` | Константы `SITE_URL`, `SITE_NAME` |
| `web/src/App.tsx` | Маршрут `/privacy` |
| `web/src/components/LandingBlocks.tsx` | Ссылка «Конфиденциальность» в footer |
| `web/src/pages/AuthPage.tsx` | `<meta robots noindex>` |
| `web/src/pages/DashboardPage.tsx` | `<meta robots noindex>` |
| `web/src/main.tsx` | `HelmetProvider` |

### SSR-совместимость

| Файл | Изменение |
|------|-----------|
| `web/src/auth.ts` | Guard `localStorage` для prerender |
| `web/src/context/LocaleContext.tsx` | Guard `localStorage` для prerender |

### Nginx (`web/nginx/default.conf`)

- `X-Robots-Tag: noindex, nofollow` для `/app`, `/app/*`, `/auth`
- Явная раздача `robots.txt` и `sitemap.xml`

### Зависимости

- `react-helmet-async` — runtime meta-теги для SPA-маршрутов
- `vite-prerender-plugin` — prerender `/` при сборке

### Стили

- `web/src/styles/global.css` — классы `.legal-page*` для страницы privacy

---

## 2. Google Search Console (GSC)

### 2.1. Добавление property

1. Откройте [Google Search Console](https://search.google.com/search-console).
2. Нажмите **Добавить ресурс**.
3. Рекомендуется **Домен** (`pitomo.go-rshok.ru`) — покрывает все поддомены и протоколы.
4. Подтвердите через **DNS TXT-запись** у регистратора домена.
5. Дождитесь статуса «Подтверждено».

### 2.2. Отправка sitemap

1. В GSC: **Файлы Sitemap** → **Добавить новую карту сайта**.
2. URL: `https://pitomo.go-rshok.ru/sitemap.xml`
3. Отправьте и проверьте статус «Успешно» через 1–2 дня.

### 2.3. Проверка URL

1. **Проверка URL** → введите `https://pitomo.go-rshok.ru/`.
2. Убедитесь:
   - HTTP 200
   - Индексирование разрешено
   - User canonical = `https://pitomo.go-rshok.ru/`
   - В rendered HTML виден H1 «Цифровой паспорт питомца…»
3. Аналогично проверьте `/privacy`.
4. Для `/app` и `/auth` — убедитесь, что Google видит `noindex`.

### 2.4. Связка с GA4

1. В GA4: **Администратор** → **Связь с Search Console**.
2. Выберите property GSC и подтвердите связь.

### 2.5. Уведомления

- В GSC → **Настройки** → **Пользователи и разрешения** — добавьте минимум 2 owner.
- Включите email-уведомления о критичных проблемах.

---

## 3. Google Analytics 4 (GA4)

### 3.1. Создание property

1. [Google Analytics](https://analytics.google.com/) → **Администратор** → **Создать ресурс**.
2. Название: `Pitomo Production`.
3. Часовой пояс: `(GMT+03:00) Moscow`.
4. Валюта: `RUB`.

### 3.2. Web stream

1. **Платформы данных** → **Веб**.
2. URL: `https://pitomo.go-rshok.ru`
3. Скопируйте **Measurement ID** (формат `G-XXXXXXXXXX`).

### 3.3. Установка тега (ручная — не включена в код)

Добавьте Google tag в `web/index.html` перед `</head>`:

```html
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX');
</script>
```

> Для SPA настройте отправку `page_view` при client-side navigation (React Router) или используйте GTM.

### 3.4. Key events

Отметьте как ключевые события:

- `sign_up` / успешный вход через Telegram
- `generate_lead` — создание первого питомца
- `form_submit` — отправка форм

### 3.5. Internal traffic filter

1. GA4 → **Администратор** → **Потоки данных** → ваш web stream.
2. **Настройка тега** → **Показать все** → **Define internal traffic**.
3. Добавьте IP офиса/разработчиков.
4. Активируйте фильтр (сначала Testing, затем Active).

---

## 4. Google Ads

### 4.1. Связка с GA4

1. Google Ads → **Инструменты** → **Связанные аккаунты** → **Google Analytics 4**.
2. Свяжите GA4 property с аккаунтом Ads.

### 4.2. Конверсии

1. Google Ads → **Цели** → **Конверсии** → **Новая конверсия**.
2. Источник: **Импорт из Google Analytics 4**.
3. Выберите key events (например, `generate_lead`).

### 4.3. UTM для рекламных кампаний

Используйте единый словарь:

```
https://pitomo.go-rshok.ru/?utm_source=google&utm_medium=cpc&utm_campaign=pitomo_launch&utm_content=hero_cta
```

- Только lowercase
- Не ставьте UTM на внутренние ссылки сайта

---

## 5. Дополнительно (рекомендуется)

### Bing Webmaster Tools

1. [Bing Webmaster Tools](https://www.bing.com/webmasters/)
2. Добавьте сайт или импортируйте из GSC
3. Отправьте тот же sitemap

### Яндекс Вебмастер (для RU-рынка)

1. [Яндекс Вебмастер](https://webmaster.yandex.ru/)
2. Добавьте `https://pitomo.go-rshok.ru`
3. Подтвердите через DNS/meta/HTML-файл
4. Добавьте sitemap
5. Свяжите с Яндекс Метрикой

---

## 6. Post-launch checklist

### День деплоя

- [ ] `https://pitomo.go-rshok.ru/` → 200, HTTPS без mixed content
- [ ] `https://pitomo.go-rshok.ru/robots.txt` → 200, корректное содержимое
- [ ] `https://pitomo.go-rshok.ru/sitemap.xml` → 200, валидный XML
- [ ] View Source `/` — H1 и основной текст в HTML (prerender)
- [ ] `/privacy` доступна, ссылка в footer работает
- [ ] `/app` и `/auth` отдают `X-Robots-Tag: noindex, nofollow`
- [ ] JSON-LD валиден: [Schema Markup Validator](https://validator.schema.org/)
- [ ] OG-теги: [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) или аналог
- [ ] Sitemap отправлен в GSC и Bing
- [ ] URL Inspection для `/` и `/privacy` в GSC
- [ ] GA4 Realtime показывает визиты (после установки тега)
- [ ] Staging/preview закрыт от индексации

### Через 1–2 недели

- [ ] GSC → **Индексирование страниц** — нет unexpected exclusions
- [ ] GSC → **Эффективность** — первые impressions/clicks
- [ ] Проверить, что `/app/*` не попали в индекс
- [ ] Обновить `lastmod` в sitemap при существенных изменениях контента

### Через 28+ дней

- [ ] GSC → **Core Web Vitals** — полевые данные
- [ ] Сегментация organic traffic: brand / non-brand
- [ ] CRM-сверка качества лидов из Organic

---

## 7. Обслуживание sitemap

При изменении публичных страниц обновите `web/public/sitemap.xml`:

- Меняйте `lastmod` только при **существенных** изменениях контента
- Включайте только canonical, индексируемые URL с HTTP 200
- Не добавляйте `/app`, `/auth`, redirect-URL или staging

После изменения — redeploy и переотправьте sitemap в GSC.

---

## 8. Что клиент делает вручную

| Задача | Где |
|--------|-----|
| DNS TXT для GSC | Регистратор домена |
| Установка GA4 / GTM тега | `web/index.html` или GTM |
| Создание GA4 property и key events | Google Analytics |
| Отправка sitemap | GSC, Bing, Яндекс Вебмастер |
| URL Inspection ключевых страниц | GSC |
| Настройка Google Ads + импорт конверсий | Google Ads |
| Связка GSC ↔ GA4 | GA4 Admin |
| Internal traffic filter | GA4 |
| Bing / Яндекс Вебмастер | Соответствующие кабинеты |
| Consent Mode / cookie banner (если нужен для EU/рекламы) | Отдельная задача |

Analytics **не** включена в текущий diff — только подготовлена документация.
