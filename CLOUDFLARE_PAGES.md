# Деплой на Cloudflare Pages + домен oktashop.store

Сайт — статический экспорт Next.js (`output: "export"` → папка `out/`),
поэтому Cloudflare Pages подходит идеально: CDN, HTTPS и домен — бесплатно.

Этот документ — **план подключения**. Домен, NS и DNS меняем только после
успешной сборки и проверки (шаги 4–6 выполняет владелец вручную).

---

## 1. Подключение репозитория (Cloudflare Dashboard)

**Workers & Pages → Create → Pages → Connect to Git** (нужен GitHub-апп
Cloudflare, доступ только к репозиторию `x8haker/oktashop`).

Настройки сборки (Build settings):

| Параметр | Значение |
|---|---|
| Framework preset | **Next.js** (или None) |
| Build command | `npm run build` |
| Build output directory | `out` |
| Root directory | *(пусто)* |

Переменные окружения (**Environment variables** — Production):

| Имя | Значение | Зачем |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://oktashop.store` | все абсолютные URL, metadataBase, JSON-LD, llms.txt, sitemap, robots |
| `NODE_VERSION` | `22` | как в GitHub Actions |

**Не задавать** `NEXT_PUBLIC_BASE_PATH` — на собственном домене сайт живёт в
корне (`basePath` в `next.config.ts` становится `undefined`).

`prebuild` (входит в `npm run build`) сам сгенерирует `public/llms.txt`
под `NEXT_PUBLIC_SITE_URL` и `public/catalog-stats.json`.

## 2. Первый деплой

1. Deploy → ждать сборку (зелёный `/*` в логе).
2. Полученный URL вида `<project>.pages.dev` — открыть и проверить:
   главная, `/shop/`, карточка товара, `/faq/`, `/admin/` (вход по паролю),
   `https://<project>.pages.dev/llms.txt`, `/robots.txt`, `/sitemap.xml`.
3. Проверить, что в HTML `<title>` и JSON-LD содержат `oktashop.store`.

## 3. Совместимость со старым GitHub Pages (до переключения домена)

- `.github/workflows/deploy.yml` **не изменяется**: сайт продолжает
  публиковаться на `https://x8haker.github.io/oktashop/` как раньше.
- Оба деплоя собираются из одного `main`: GitHub Actions задаёт
  `NEXT_PUBLIC_BASE_PATH=/oktashop`, Cloudflare Pages — `NEXT_PUBLIC_SITE_URL`.
  Код разделяет их автоматически (`lib/asset.ts`: `SITE_URL`, `asset()`, `BASE_PATH`).
- После стабилизации нового домена GitHub Pages можно отключить
  (Settings → Pages → Disable) либо оставить зеркалом.

## 4. Домен oktashop.store (ВЫПОЛНЯЕТ ВЛАДЕЛЕЦ, отдельно)

1. **Cloudflare → Add a domain** (`oktashop.store`, тариф Free) → зона создана.
2. **Spaceship → Management → Nameservers** → заменить на выданные Cloudflare NS
   (2 адреса). Делегирование применяется до 24 часов, обычно быстрее.
3. **Pages project → Custom domains → Set up a custom domain** → `oktashop.store`
   (Cloudflare сам создаст A/AAAA-записи, SSL = Full (strict) включается сам).
4. `www.oktashop.store` → Redirect to `oktashop.store` (Bulk Redirects или правило
   на зоне).
5. **Проверка**: `https://oktashop.store/` → 200, сертификат валиден,
   `https://oktashop.store/llms.txt` содержит `oktashop.store`.

## 5. Заказы: обновить ALLOWED_ORIGIN (ВЫПОЛНЯЕТ ВЛАДЕЛЕЦ, после шага 4)

Worker проверяет `Origin` запроса (если переменная задана). Сейчас в панели
Cloudflare у воркера `oktashop-order` значение:

```
ALLOWED_ORIGIN = https://x8haker.github.io
```

После подключения домена заказы с `https://oktashop.store` будут получать
**403 origin**. Нужно изменить на:

```
ALLOWED_ORIGIN = https://oktashop.store
```

(иначе временно убрать переменную — тогда проверка источника выключается).

**Важно:** это правка одной переменной в панели Cloudflare — никакие другие
настройки воркера (KV-namespace `ORDERS`, `TG_BOT_TOKEN`, `TG_CHAT_ID`,
`ADMIN_KEY`) не трогаем.

Заодно стоит выполнить отложенные шаги из `worker/DEPLOY.md`, если ещё не
сделаны: KV-namespace `ORDERS`, секрет `ADMIN_KEY`, вставка актуального кода
`worker/order-worker.js`.

## 6. SEO-переезд (после стабилизации, отдельное решение)

Чтобы не потерять проиндексированные страницы `x8haker.github.io/oktashop/*`:

1. **Google Search Console** и **Яндекс.Вебмастер**: добавить новый домен,
   подтвердить владельца, отправить `https://oktashop.store/sitemap.xml`.
2. **Cloudflare → Rules → Redirect Rules** (зона oktashop.store):
   - When: hostname equals `x8haker.github.io` AND URI starts with `/oktashop`
   - Then: 301 redirect to `https://oktashop.store${uri.replace(/^\/oktashop/, "")}`
3. Старый GitHub Pages отключить через 1–2 месяца после стабильного трафика.

## 7. Админка на новом домене

`https://oktashop.store/admin/` — работает без изменений: пароль тот же
(`lib/admin.ts`), GitHub-токен и ключи Worker'а хранятся в localStorage
**конкретного браузера** — после смены домена их нужно ввести заново
(localStorage привязан к origin).

## 8. Чек-лист перед переключением NS

- [ ] Сборка на Cloudflare Pages зелёная
- [ ] Главная, каталог, карточки, `/faq/`, `/otakuwear/`, `/admin/` — 200
- [ ] Заказ с нового URL приходит в Telegram (тестовый заказ)
- [ ] `llms.txt`, `robots.txt`, `sitemap.xml` содержат `oktashop.store`
- [ ] JSON-LD Organization и FAQPage на месте
- [ ] `ALLOWED_ORIGIN` обновлён (шаг 5)
