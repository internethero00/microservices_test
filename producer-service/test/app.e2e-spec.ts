import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { RabbitmqService } from '../src/rabbitmq/rabbitmq.service';

describe('Producer Service (e2e)', () => {
  let app: INestApplication;
  let publishMock: jest.Mock;

  beforeAll(async () => {
    publishMock = jest.fn().mockResolvedValue(undefined);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RabbitmqService)
      .useValue({
        publish: publishMock,
        onModuleInit: jest.fn(),
        onModuleDestroy: jest.fn(),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    publishMock.mockClear();
  });

  describe('POST /messages', () => {
    it('201 — returns id, timestamp, payload on valid input', async () => {
      const payload = { text: 'hello', userId: 7 };

      const { body, status } = await request(app.getHttpServer())
        .post('/messages')
        .send({ payload });

      expect(status).toBe(201);
      expect(body.id).toMatch(/^[\da-f-]{36}$/);
      expect(body.payload).toEqual(payload);
      expect(new Date(body.timestamp).getTime()).not.toBeNaN();
    });

    it('201 — calls RabbitmqService.publish with the correct exchange', async () => {
      await request(app.getHttpServer())
        .post('/messages')
        .send({ payload: { x: 1 } })
        .expect(201);

      expect(publishMock).toHaveBeenCalledTimes(1);
      const [exchange, routingKey] = publishMock.mock.calls[0];
      expect(exchange).toBe('messages.exchange');
      expect(routingKey).toBe('messages');
    });

    it('400 — missing payload field', async () => {
      await request(app.getHttpServer()).post('/messages').send({}).expect(400);
    });

    it('400 — payload is not an object', async () => {
      await request(app.getHttpServer())
        .post('/messages')
        .send({ payload: 'string-is-invalid' })
        .expect(400);
    });

    it('400 — payload is null', async () => {
      await request(app.getHttpServer())
        .post('/messages')
        .send({ payload: null })
        .expect(400);
    });

    it('500 — RabbitMQ publish failure propagates as 500', async () => {
      publishMock.mockRejectedValueOnce(new Error('broker unavailable'));

      await request(app.getHttpServer())
        .post('/messages')
        .send({ payload: { test: true } })
        .expect(500);
    });
  });
});
