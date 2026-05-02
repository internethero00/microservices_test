import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import axios from 'axios';
import { ConsumeMessage } from 'amqplib';
import { AppModule } from '../src/app.module';
import { RabbitmqService } from '../src/rabbitmq/rabbitmq.service';
import { TelegramService } from '../src/telegram/telegram.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('Telegram Service (e2e)', () => {
  let app: INestApplication;
  let telegramService: TelegramService;
  let rabbitmqMock: {
    consume: jest.Mock;
    ack: jest.Mock;
    nack: jest.Mock;
    onModuleInit: jest.Mock;
    onModuleDestroy: jest.Mock;
  };

  beforeAll(async () => {
    rabbitmqMock = {
      consume: jest.fn().mockResolvedValue(undefined),
      ack: jest.fn(),
      nack: jest.fn(),
      onModuleInit: jest.fn(),
      onModuleDestroy: jest.fn(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RabbitmqService)
      .useValue(rabbitmqMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    telegramService = moduleFixture.get(TelegramService);
    mockedAxios.post = jest.fn().mockResolvedValue({ data: { ok: true } });
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => jest.clearAllMocks());

  describe('GET /health', () => {
    it('returns 200 with status ok', () => {
      return request(app.getHttpServer())
        .get('/health')
        .expect(200)
        .expect({ status: 'ok', service: 'telegram-service' });
    });
  });

  describe('POST /notifications/send', () => {
    const validBody = {
      messageId: 'aabb-ccdd',
      text: 'Order shipped',
      timestamp: '2024-06-01T10:00:00.000Z',
    };

    it('201 — calls Telegram API and returns { sent: true }', async () => {
      const { body, status } = await request(app.getHttpServer())
        .post('/notifications/send')
        .send(validBody);

      expect(status).toBe(201);
      expect(body).toEqual({ sent: true });
      expect(mockedAxios.post).toHaveBeenCalledWith(
        expect.stringContaining('/sendMessage'),
        expect.objectContaining({ chat_id: expect.any(String) }),
      );
    });

    it('400 — missing messageId', () => {
      return request(app.getHttpServer())
        .post('/notifications/send')
        .send({ text: 'hi', timestamp: '2024-01-01T00:00:00.000Z' })
        .expect(400);
    });

    it('400 — missing text', () => {
      return request(app.getHttpServer())
        .post('/notifications/send')
        .send({ messageId: 'x', timestamp: '2024-01-01T00:00:00.000Z' })
        .expect(400);
    });

    it('500 — Telegram API failure propagates', async () => {
      mockedAxios.post.mockRejectedValueOnce(new Error('Telegram timeout'));

      await request(app.getHttpServer())
        .post('/notifications/send')
        .send(validBody)
        .expect(500);
    });
  });

  describe('Queue message handling (integration)', () => {
    const notification = {
      messageId: 'queue-msg-1',
      text: 'Processed: {"orderId":7}',
      timestamp: '2024-06-01T11:00:00.000Z',
    };

    function makeMsg(content: object): ConsumeMessage {
      return {
        content: Buffer.from(JSON.stringify(content)),
        properties: { headers: {} },
        fields: {},
      } as unknown as ConsumeMessage;
    }

    it('acks message and sends to Telegram', async () => {
      await telegramService.onModuleInit();
      const handler = rabbitmqMock.consume.mock.calls[0][1];

      await handler(makeMsg(notification));

      expect(rabbitmqMock.ack).toHaveBeenCalled();
      expect(mockedAxios.post).toHaveBeenCalled();
    });

    it('nacks on Telegram API failure', async () => {
      mockedAxios.post.mockRejectedValueOnce(new Error('network'));
      await telegramService.onModuleInit();
      const handler = rabbitmqMock.consume.mock.calls[0][1];

      await handler(makeMsg(notification));

      expect(rabbitmqMock.nack).toHaveBeenCalledWith(expect.anything(), false);
    });

    it('acks and drops a malformed message', async () => {
      await telegramService.onModuleInit();
      const handler = rabbitmqMock.consume.mock.calls[0][1];

      const bad = { content: Buffer.from('bad'), properties: { headers: {} }, fields: {} } as unknown as ConsumeMessage;
      await handler(bad);

      expect(rabbitmqMock.ack).toHaveBeenCalled();
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });
  });
});
