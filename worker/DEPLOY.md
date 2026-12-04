# Деплой Cloudflare Worker (заказы в Telegram)

Пошагово — аккаунт Cloudflare создаётся бесплатно, карта не нужна.

## 1. Регистрация

1. Открой <https://dash.cloudflare.com/sign-up>.
2. Email + пароль → Sign up (тариф **Free**).
3. На приветственном экране выбери **Workers & Pages** (можно пропустить онбординг).

## 2. Создание Worker

1. **Workers & Pages → Create → Create Worker**.
2. Имя: `oktashop-order` → **Deploy**.

## 3. Вставить код

1. На странице воркера нажми **Edit code** (справа сверху).
2. Удали всё в редакторе.
3. Вставь **целиком** содержимое файла `worker/order-worker.js` из этого репозитория.
4. **Deploy**.

## 4. Секреты (токен и chat_id)

**Workers & Pages → `oktashop-order` → Settings → Variables and Secrets → Add**.

Добавь четыре переменные:

| Имя | Тип | Значение |
|---|---|---|
| `TG_BOT_TOKEN` | Secret | токен бота «Тли» — открой `C:\Users\user\Desktop\parser\somon-deal-hunter\.env`, строка `TELEGRAM_BOT_TOKEN` (без кавычек) |
| `TG_CHAT_ID` | Secret | `8009176946` (тот же `.env`, строка `TELEGRAM_CHAT_ID`) |
| `ADMIN_KEY` | Secret | любая длинная случайная строка — ключ для чтения заказов в админке `/admin` (сгенерируй сам, например 32 символа) |
| `ALLOWED_ORIGIN` | Text | `https://x8haker.github.io` |

> **Смена домена:** после подключения `oktashop.store` (см. `CLOUDFLARE_PAGES.md`,
> шаг 5) значение `ALLOWED_ORIGIN` нужно изменить на `https://oktashop.store` —
> иначе заказы с нового домена будут отклоняться проверкой источника.
> Остальные настройки (KV `ORDERS`, `ADMIN_KEY`, токены) при этом не трогаются.

> Токен и chat_id живут только в секретах Worker — в код сайта они не попадают.

Нажми **Deploy**.

## 5. Тест

Открой в браузере (подставь свой поддомен):

```
https://oktashop-order.<твоё-имя>.workers.dev/order
```

Должен вернуться JSON `{"ok":false,"error":"not found"}` — значит воркер жив.

Проверка отправкой заказа (в PowerShell):

```powershell
Invoke-RestMethod -Method Post -Uri "https://oktashop-order.<имя>.workers.dev/order" `
  -ContentType "application/json" `
  -Body '{"name":"Тест","phone":"+992 90 000 0000","city":"Душанбе","details":"тест","items":[{"name":"ХУДИ TEST","size":"M","qty":1,"price":550}],"subtotal":550,"text":"Тест заказа"}'
```

Ожидаемый результат: `{"ok":true}` и сообщение от «Тли» в Telegram.

## 6. Подключить к сайту

Скопируй URL вида `https://oktashop-order.<имя>.workers.dev/order` и скажи его мне —
я впишу его в `lib/config.ts: telegram.workerUrl`, запушу, и заказы с чекаута
начнут приходить в Telegram автоматически.

Пока `workerUrl` пуст — работает запасной режим (текст заказа на экране + кнопка
копирования), сайт полностью функционален.

## 7. Хранилище заказов (KV) для админки

Чтобы заказы копились и их можно было смотреть в админке `/admin`, привяжи
KV-namespace к Worker:

1. **Workers & Pages → KV → Create a namespace** → имя `orders` → **Add**.
2. Вернись к воркеру `oktashop-order` → **Settings → Bindings → Add binding**:
   - тип: **KV Namespace**
   - **Binding name**: `ORDERS` (именно так, иначе Worker его не увидит)
   - namespace: `orders`
3. **Deploy**.
4. Проверь: `curl -H "X-Admin-Key: <ADMIN_KEY>" https://<имя>.workers.dev/orders`
   → `{"ok":true,"orders":[...]}`.

Заказы хранятся 90 дней (TTL), после — удаляются автоматически.
Если KV не привязан, сайт продолжает слать заказы в Telegram как раньше,
а админка покажет подсказку про настройку.

## 8. Админка /admin

- Адрес: `https://x8haker.github.io/oktashop/admin/` (в меню и sitemap не
  выводится, от поисковиков скрыт через `noindex`).
- Пароль: `oktashop-admin` — сменить в `lib/admin.ts` (константа
  `ADMIN_PASSWORD`) и запушить.
- **GitHub-токен** (для изменения товаров): GitHub → Settings → Developer
  settings → **Personal access tokens → Fine-grained tokens → Generate new**:
  - Repository access: `Only select repositories` → `x8haker/oktashop`
  - Permissions → **Contents: Read and write** (это позволяет коммитить)
  - срок действия — по желанию (рекомендую 90 дней)
- **Worker URL + ADMIN_KEY** — из разделов 6 и 7 выше: нужны для вкладки
  «Заказы».

Все ключи хранятся только в localStorage вашего браузера — в сайт и в
репозиторий они не попадают.
