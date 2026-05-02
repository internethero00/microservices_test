import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { ConsumeMessage } from 'amqplib';
import { AppModule } from '../src/app.module';
import { RabbitmqService } from '../src/rabbitmq/rabbitmq.service';
import { ConsumerService } from '../src/consumer/consumer.service';

function makeMsg(content: object, xDeathCount = 0): ConsumeMessage {
  return {
    content: Buffer.from(JSON.stringify(content)),
    properties: {
      headers: xDeathCount ? { 'x-death': [{ count: xDeathCount }] } : {},
    },
    fields: {},
  } as unknown as ConsumeMessage;
}

describe('Consumer Service (e2e)', () => {
  let app: INestApplication;
  let rabbitmqMock: {
    consume: jest.Mock;
    ack: jest.Mock;
    nack: jest.Mock;
    publish: jest.Mock;
    onModuleInit: jest.Mock;
    onModuleDestroy: jest.Mock;
  };
  let consumerService: ConsumerService;

  beforeAll(async () => {
    rabbitmqMock = {
      consume: jest.fn().mockResolvedValue(undefined),
      ack: jest.fn(),
      nack: jest.fn(),
      publish: jest.fn().mockResolvedValue(undefined),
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
    await app.init();

    consumerService = moduleFixture.get(ConsumerService);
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
        .expect({ status: 'ok', service: 'consumer-service' });
    });
  });

  describe('ConsumerService.handleMessage (integration)', () => {
    const validPayload = {
      id: 'aabbccdd-0000-1111-2222-333344445555',
      timestamp: '2024-06-01T12:00:00.000Z',
      payload: { action: 'order.created', orderId: 99 },
    };

    it('acks the message and publishes notification for valid input', async () => {
      const msg = makeMsg(validPayload);
      await consumerService.handleMessage(msg);

      expect(rabbitmqMock.ack).toHaveBeenCalledWith(msg);
      expect(rabbitmqMock.publish).toHaveBeenCalledWith(
        'notifications.exchange',
        'notifications',
        expect.objectContaining({ messageId: validPayload.id }),
      );
    });

    it('nacks (dead-letter) when notification publish fails', async () => {
      rabbitmqMock.publish.mockRejectedValueOnce(new Error('broker down'));
      const msg = makeMsg(validPayload);
      await consumerService.handleMessage(msg);

      expect(rabbitmqMock.nack).toHaveBeenCalledWith(msg, false);
    });

    it('acks and silently drops a malformed message', async () => {
      const msg = {
        content: Buffer.from('not-json'),
        properties: { headers: {} },
        fields: {},
      } as unknown as ConsumeMessage;

      await consumerService.handleMessage(msg);

      expect(rabbitmqMock.ack).toHaveBeenCalled();
      expect(rabbitmqMock.publish).not.toHaveBeenCalled();
    });

    it('acks and discards message that has exceeded MAX_RETRIES', async () => {
      const msg = makeMsg(validPayload, 3);
      await consumerService.handleMessage(msg);

      expect(rabbitmqMock.ack).toHaveBeenCalled();
      expect(rabbitmqMock.publish).not.toHaveBeenCalled();
    });

    it('still acks messages with x-death count below limit', async () => {
      const msg = makeMsg(validPayload, 2);
      await consumerService.handleMessage(msg);

      expect(rabbitmqMock.ack).toHaveBeenCalled();
      expect(rabbitmqMock.publish).toHaveBeenCalled();
    });
  });
});
