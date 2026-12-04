# Деплой на Cloudflare Workers (GitHub Integration)

Сайт — статический экспорт Next.js (`output: "export"` → папка `out/`),
поэтому на Cloudflare Workers живёт как **статические ассеты** (конфиг —
`wrangler.jsonc`, воркер-скрипт не нужен). Заказы обрабатывает отдельный
воркер `oktashop-order` — этот документ его не затрагивает.

Этапы: сначала деплой на `oktashop.<account>.workers.dev`, после проверки —
домен `oktashop.store`. DNS/NS меняет владелец отдельно.

---

## 1. Локальная проверка (до любого деплоя)

```bash
npm ci                  # зависимости (wrangler — devDependency)
npm run build           # prebuild: catalog-stats.js + llms.js → next build → out/
npx wrangler deploy --dry-run   # валидация wrangler.jsonc БЕЗ публикации
npm run preview         # локальный сервер: http://localhost:8787
```

При локальной сборке `NEXT_PUBLIC_SITE_URL` не задан — `llms.txt` и метаданные
получат fallback `x8haker.github.io`. Для сборки «как на проде»:

```powershell
$env:NEXT_PUBLIC_SITE_URL='https://oktashop.<account>.workers.dev'; npm run build
```

## 2. Создание воркера и первый деплой (Cloudflare Dashboard)

**Workers & Pages → Create → Worker → Deploy (Hello World) → Edit code:**
удалить содержимое редактора (скрипт не нужен) → **Deploy**.
Имя воркера: **`oktashop`** (соответствует `"name"` в `wrangler.jsonc`) →
адрес `https://oktashop.<account>.workers.dev`.

Дальше два варианта (GitHub Integration предпочтительнее):

### Вариант A — GitHub Integration (рекомендуется)

**Workers & Pages → `oktashop` → Settings → Build → Connect to Git**
(нужен GitHub-апп Cloudflare с доступом к `x8haker/oktashop`):

| Параметр | Значение |
|---|---|
| Framework preset | Next.js (или None) |
| Build command | `npm run build` |
| Build output directory | `out` |
| Root directory | *(пусто)* |

Переменные окружения (**Environment variables**, Production):

| Имя | Значение | Зачем |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://oktashop.<account>.workers.dev` | абсолютные URL: metadataBase, JSON-LD, llms.txt, sitemap, robots |
| `NODE_VERSION` | `22` | как в GitHub Actions |

**Не задавать** `NEXT_PUBLIC_BASE_PATH` — воркер отдаёт сайт из корня.

Каждый пуш в `main` пересобирает и публикует сайт автоматически.

### Вариант B — деплой с машины (без CI)

```bash
$env:NEXT_PUBLIC_SITE_URL='https://oktashop.<account>.workers.dev'
npm run build
npx wrangler deploy        # или npm run deploy
```

`wrangler` попросит логин один раз (`wrangler login`, браузер).

## 3. Что проверить после первого деплоя

- [ ] `https://oktashop.<account>.workers.dev/` — главная, без `/oktashop` в путях
- [ ] `/shop/`, карточка товара, `/faq/`, `/otakuwear/`, `/collections/` — 200
- [ ] `/admin/` — логин-экран (пароль `oktashop-admin`, `lib/admin.ts`)
- [ ] `/nonexistent/` — **404.html с настоящим статусом 404**
- [ ] `/faq` → 301 на `/faq/` (trailing slash)
- [ ] `/llms.txt`, `/robots.txt`, `/sitemap.xml` — 200 и содержат адрес воркера
- [ ] HTML главной: `<title>` и JSON-LD `url` содержат `oktashop.<account>.workers.dev`
- [ ] В HTML нет строк `x8haker.github.io` и `/oktashop/`
- [ ] Фото товаров и лукбука грузятся (сетевая вкладка: 200, кэш `immutable` для `/_next/static/*`)
- [ ] Тестовый заказ: форма на сайте → уведомление в Telegram
- [ ] Корзина: добавление товара, переход в `/cart/`, оформление заказа

## 4. Старый GitHub Pages остаётся рабочим

- `.github/workflows/deploy.yml` **сохранён** как резервное зеркало
  (`https://x8haker.github.io/oktashop/`, basePath `/oktashop`) — не удалять
  и не менять до отдельного решения.
- Оба деплоя собираются из одного `main` и разделяются env-переменными
  (`lib/asset.ts`: `SITE_URL` / `asset()` / `BASE_PATH`) — не мешают друг другу.

## 5. Домен oktashop.store (ВЫПОЛНЯЕТ ВЛАДЕЛЕЦ, отдельно)

1. **Cloudflare → Add a domain** (`oktashop.store`, тариф Free) → зона создана.
2. **Spaceship → Nameservers** → заменить на выданные Cloudflare NS.
   Делегирование — до 24 часов.
3. **Воркер `oktashop` → Settings → Domains & Routes → Add custom domain**
   → `oktashop.store` (SSL включается автоматически).
4. `www.oktashop.store` → редирект на `oktashop.store`.
5. Сменить `NEXT_PUBLIC_SITE_URL` на `https://oktashop.store` и пересобрать
   (в GitHub Integration — в настройках переменных окружения).
6. Проверить пункты раздела 3 для нового адреса.

## 6. Заказы: обновить ALLOWED_ORIGIN (ВЫПОЛНЯЕТ ВЛАДЕЛЕЦ)

Worker заказов проверяет заголовок `Origin` (если переменная задана).
Сейчас у `oktashop-order` в панели Cloudflare:

```
ALLOWED_ORIGIN = https://x8haker.github.io
```

Заказы с нового адреса получат **403 origin**. Нужно изменить на фактический
адрес сайта (по мере переезда):

```
ALLOWED_ORIGIN = https://oktashop.<account>.workers.dev   # затем https://oktashop.store
```

**Проверка CORS:** сам воркер уже отдаёт `Access-Control-Allow-Origin: *` и
обрабатывает `OPTIONS` — браузеру ответы доступны с любого источника.
`ALLOWED_ORIGIN` — вторая, отдельная проверка на стороне воркера (защита от
чужих форм): она пропускает запросы **без** заголовка `Origin` и требует
точного совпадения, если Origin есть. Поэтому для нового домена её нужно
обновить (или убрать переменную — проверка источника выключится).

**Важно:** правится только эта одна переменная. KV-namespace `ORDERS`,
`ADMIN_KEY`, `TG_BOT_TOKEN`, `TG_CHAT_ID` и сам код `worker/order-worker.js`
не трогаются.

Отложенные шаги по воркеру (если ещё не сделаны) — `worker/DEPLOY.md`,
разделы 7–8: KV `ORDERS`, секрет `ADMIN_KEY`, вставка актуального кода.

## 7. Админка на новом адресе

`/admin/` работает без изменений: пароль тот же (`lib/admin.ts`),
GitHub-токен и ключи воркера хранятся в localStorage **конкретного браузера** —
после смены домена/origin их нужно ввести заново.

## 8. SEO-переезд (после стабилизации, отдельное решение)

1. Google Search Console + Яндекс.Вебмастер: новый домен, sitemap
   `https://oktashop.store/sitemap.xml`.
2. Редирект `x8haker.github.io/oktashop/* → oktashop.store/*`
   (правило на зоне Cloudflare) — после переключения домена.
3. GitHub Pages отключить (`Settings → Pages → Disable`) через 1–2 месяца.

## 9. Ручные действия владельца (сводка)

| # | Где | Что сделать |
|---|---|---|
| 1 | Cloudflare | Создать воркер `oktashop` + подключить GitHub-репозиторий (раздел 2A) |
| 2 | Cloudflare | Задать `NEXT_PUBLIC_SITE_URL` и `NODE_VERSION=22` в переменных окружения |
| 3 | Cloudflare | Обновить `ALLOWED_ORIGIN` у `oktashop-order` (раздел 6) |
| 4 | Cloudflare | KV `ORDERS` + `ADMIN_KEY` + перезалить код order-воркера, если ещё не сделано (`worker/DEPLOY.md` 7–8) |
| 5 | Spaceship | Сменить NS на Cloudflare (когда решим переходить на домен) |
| 6 | Cloudflare | Привязать `oktashop.store` к воркеру, редирект `www` (раздел 5) |
| 7 | Search Console / Вебмастер | Подтвердить домен, отправить sitemap (раздел 8) |
