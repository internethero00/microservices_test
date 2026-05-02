# Микросервисы: RabbitMQ + Telegram-уведомления

Три микросервиса на NestJS, взаимодействующих через RabbitMQ, с отправкой уведомлений в Telegram.

```
Клиент → POST /messages (producer) → RabbitMQ[messages.queue]
  → consumer-service (обработка + ACK/NACK + retry через DLX)
  → RabbitMQ[notifications.queue]
  → telegram-service → Telegram Bot API
```

## Сервисы

| Сервис | Порт | Ответственность |
|---|---|---|
| producer-service | 3001 | REST API, публикует сообщения в RabbitMQ |
| consumer-service | 3002 | Получает сообщения, обрабатывает, пересылает уведомления |
| telegram-service | 3003 | Получает уведомления, отправляет в Telegram |

## Быстрый старт

### 1. Настройка окружения

```bash
cp .env.example .env
# Заполни .env: укажи TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID
```

### 2. Запуск через Docker Compose

```bash
docker-compose up --build
```

Веб-интерфейс RabbitMQ: http://localhost:15672 (guest / guest)

### 3. Отправка тестового сообщения

```bash
curl -X POST http://localhost:3001/messages \
  -H "Content-Type: application/json" \
  -d '{"payload": {"text": "Hello World", "userId": 42}}'
```

### 4. Swagger UI

- Producer: http://localhost:3001/api
- Consumer: http://localhost:3002/api
- Telegram: http://localhost:3003/api

## Локальная разработка (без Docker)

Требования: Node 20+, запущенный RabbitMQ на localhost:5672

```bash
cd producer-service && npm install && npm run start:dev
cd consumer-service && npm install && npm run start:dev
cd telegram-service && npm install && npm run start:dev
```

## Запуск тестов

```bash
# Юнит-тесты
cd producer-service && npm test
cd consumer-service && npm test
cd telegram-service && npm test

# E2E-тесты (внешние сервисы не нужны — RabbitMQ замокан)
cd producer-service && npm run test:e2e
cd consumer-service && npm run test:e2e
cd telegram-service && npm run test:e2e
```

## Retry / DLX

Сообщения при ошибке проходят через Dead-Letter Exchange (DLX):

```
messages.queue (NACK) → messages.dlx → messages.retry.queue (TTL=5s) → messages.queue
```

После `MAX_RETRIES` попыток (по умолчанию 3) сообщение подтверждается и отбрасывается — это предотвращает бесконечный цикл повторов.

## Переменные окружения

Полный список с описаниями — в файле [.env.example](.env.example).

## Настройка Telegram-бота

1. Создай бота через [@BotFather](https://t.me/BotFather) — получи `TELEGRAM_BOT_TOKEN`
2. Напиши боту любое сообщение
3. Получи chat ID: `curl https://api.telegram.org/bot<TOKEN>/getUpdates`
4. Укажи `TELEGRAM_CHAT_ID` в `.env`
