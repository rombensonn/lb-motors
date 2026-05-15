# ЛБ Моторс — лендинг автосервиса

Одностраничный production-ready лендинг для автосервиса «ЛБ Моторс» в Химках: мобильная first-вёрстка, SEO-разметка, формы заявок, Express API, запись лидов в JSON и Telegram-уведомления.

## 1. Стек

- HTML5, CSS3 без фреймворков, Vanilla JavaScript
- Шрифты Inter и Manrope через Google Fonts с `font-display=swap`
- Node.js 18+ и Express
- `express-rate-limit`, `cors`, `dotenv`
- Хранение заявок в `server/leads.json`

## 2. Установка

```bash
cd lb-motors
npm install
cp .env.example .env
```

Заполните `.env`: домен сайта, токен Telegram-бота и `chat_id`.

## 3. Запуск

Dev-режим с перезапуском сервера:

```bash
npm run dev
```

Production-режим:

```bash
npm start
```

Проверка синтаксиса JS:

```bash
npm run check
```

По умолчанию сайт доступен на `http://localhost:3000`.

## 4. Структура проекта

```text
lb-motors/
  public/
    index.html
    privacy.html
    css/styles.css
    js/main.js
    img/
    favicon/
    robots.txt
    sitemap.xml
  server/
    index.js
    leads.json
  .env.example
  package.json
  README.md
```

## 5. Telegram-уведомления

1. Откройте Telegram и напишите `@BotFather`.
2. Создайте бота командой `/newbot`.
3. Скопируйте токен в `TELEGRAM_BOT_TOKEN`.
4. Добавьте бота в нужный чат или напишите ему лично.
5. Узнайте `chat_id`: отправьте сообщение в чат и откройте `https://api.telegram.org/bot<token>/getUpdates`.
6. Скопируйте `chat.id` в `TELEGRAM_CHAT_ID`.
7. Перезапустите сервер и отправьте тестовую заявку.

## 6. Что заменить перед запуском

- Проверить телефон перед запуском: +7 (926) 982-41-98.
- Проверить адрес на Яндекс.Картах: Московская область, Химки, улица Пожарского, 30Б.
- Проверить график работы перед запуском: ежедневно 08:30–20:00.
- Embed-код Яндекс.Карты с карточкой и пином.
- Фото бокса, команды, Якова Михайловича, Сергея и кейса УАЗ.
- Ссылки WhatsApp и Telegram.
- Канонический домен `https://lb-motors.ru/`, если домен будет другим.
- Координаты `geo` в JSON-LD.
- Реквизиты оператора в `privacy.html`.
- `robots.txt` и `sitemap.xml` под финальный домен.

## 7. Деплой

Рекомендуемый вариант для VPS:

```bash
npm ci --omit=dev
npm start
```

Для постоянного процесса используйте `pm2`:

```bash
npm install -g pm2
pm2 start server/index.js --name lb-motors
pm2 save
```

Перед сервером поставьте nginx как reverse proxy на `localhost:3000`, включите HTTPS через Let's Encrypt и настройте редирект с HTTP на HTTPS. Для российского локального бизнеса также подойдут VPS/хостинги вроде Timeweb Cloud, Selectel или аналогичные.

## 8. Production-настройки

- В `.env` укажите `NODE_ENV=production`.
- В `ALLOWED_ORIGIN` оставьте только реальные домены, например `https://lb-motors.ru,https://www.lb-motors.ru`.
- Не публикуйте `.env` в репозиторий.
- Включите SSL: формы должны работать только по HTTPS.
- Перед выкладкой минифицируйте CSS/JS через любой build-шаг или CDN/панель хостинга. Исходники оставлены читаемыми.

## 9. SEO-чеклист после запуска

- Добавить сайт в Яндекс.Вебмастер.
- Добавить сайт в Google Search Console.
- Отправить `sitemap.xml` в обе панели.
- Проверить `robots.txt`.
- Проверить микроразметку Schema.org валидатором.
- Проверить title/description после замены домена.
- Загрузить реальные изображения и OG-картинку.
- Проверить скорость в PageSpeed Insights.
- Проверить кликабельность телефона и маршрута на мобильном.
- Добавить реальные отзывы/даты, если нужны точные даты в карточках отзывов.
