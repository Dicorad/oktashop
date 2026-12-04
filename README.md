# OKTASHOP® — NOT MADE TO FIT IN.

Сайт streetwear-магазина OKTASHOP (Душанбе): каталог, корзина и оформление
заказа с переходом в Telegram (оплата при получении).

**Демо-режим:** цены и размеры — временные, уточняются у поставщика.
Фото — реальные, из каталога магазина.

Список найденных проблем: `BUGS.md`. Что уже исправлено: `FIXES.md`.

## Стек

- Next.js 15 (App Router) + React 19 + TypeScript
- Tailwind CSS, GSAP/ScrollTrigger, Lenis, Framer Motion, Lucide
- Статический экспорт → Cloudflare Workers (см. `CLOUDFLARE.md`);
  временно дублируется на GitHub Pages (`deploy.yml` — резервное зеркало)

## Локальный запуск

```bash
npm ci
npm run dev
```

## Публикация

**Основной прод — Cloudflare Workers** (`CLOUDFLARE.md`): сборка `npm run build`
(статический экспорт в `out/`), конфиг — `wrangler.jsonc`, деплой через
GitHub Integration при пуше в `main` или вручную `npm run deploy`.

**Резервное зеркало — GitHub Actions** (`.github/workflows/deploy.yml`) при пуше
в ветку `main`: `NEXT_PUBLIC_BASE_PATH=/oktashop` → `npm run build` → деплой на
GitHub Pages (`https://<логин>.github.io/oktashop/`). Workflow сохранён как
страховка до отдельного решения о его отключении.

Разделение деплоев — через env-переменные (`lib/asset.ts`):
`NEXT_PUBLIC_SITE_URL` задаётся на Cloudflare, `NEXT_PUBLIC_BASE_PATH` — в
GitHub Actions.

## Структура

```
app/            страницы (главная, /shop, /product/[slug], /cart, /checkout, …)
components/     UI-компоненты (Navbar, ProductCard, QuickView, …)
lib/            данные каталога, корзина, конфиг, ассеты
public/         реальные фото товаров (products/) и лукбука (lookbook/)
```
