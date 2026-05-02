# Microservices: RabbitMQ + Telegram Notifications

Three NestJS microservices communicating via RabbitMQ, with Telegram notifications.

```
Client → POST /messages (producer) → RabbitMQ[messages.queue]
  → consumer-service (process + ACK/NACK + retry via DLX)
  → RabbitMQ[notifications.queue]
  → telegram-service → Telegram Bot API
```

## Services

| Service | Port | Responsibility |
|---|---|---|
| producer-service | 3001 | REST API, publishes to RabbitMQ |
| consumer-service | 3002 | Consumes messages, processes, forwards notifications |
| telegram-service | 3003 | Consumes notifications, sends to Telegram |

## Quick Start

### 1. Configure environment

```bash
cp .env.example .env
# Edit .env: set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID
```

### 2. Start with Docker Compose

```bash
docker-compose up --build
```

RabbitMQ Management UI: http://localhost:15672 (guest / guest)

### 3. Send a test message

```bash
curl -X POST http://localhost:3001/messages \
  -H "Content-Type: application/json" \
  -d '{"payload": {"text": "Hello World", "userId": 42}}'
```

### 4. Swagger UI

- Producer: http://localhost:3001/api
- Consumer: http://localhost:3002/api
- Telegram: http://localhost:3003/api

## Local Development (without Docker)

Prerequisites: Node 20+, running RabbitMQ on localhost:5672

```bash
# Each service:
cd producer-service && npm install && npm run start:dev
cd consumer-service && npm install && npm run start:dev
cd telegram-service && npm install && npm run start:dev
```

## Running Tests

```bash
# Unit tests
cd producer-service && npm test
cd consumer-service && npm test
cd telegram-service && npm test

# E2E tests (no external services needed — RabbitMQ is mocked)
cd producer-service && npm run test:e2e
cd consumer-service && npm run test:e2e
cd telegram-service && npm run test:e2e
```

## Retry / DLX Flow

Failed messages go through a Dead-Letter Exchange (DLX):

```
messages.queue (NACK) → messages.dlx → messages.retry.queue (TTL=5s) → messages.queue
```

After `MAX_RETRIES` (default 3) the message is acknowledged and discarded (prevents infinite loops).

## Environment Variables

See [.env.example](.env.example) for the full list with descriptions.

## Telegram Bot Setup

1. Create a bot via [@BotFather](https://t.me/BotFather) — get `TELEGRAM_BOT_TOKEN`
2. Add the bot to a chat/group
3. Get the chat ID: `curl https://api.telegram.org/bot<TOKEN>/getUpdates`
4. Set `TELEGRAM_CHAT_ID` in `.env`
