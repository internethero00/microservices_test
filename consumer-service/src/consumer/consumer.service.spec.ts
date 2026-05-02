import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ConsumeMessage } from 'amqplib';
import { ConsumerService } from './consumer.service';
import { RABBITMQ_CONSUMER, RABBITMQ_PUBLISHER } from '../rabbitmq/rabbitmq.interfaces';
import { MESSAGE_PROCESSOR } from './message-processor.interface';

function makeMockMsg(content: object, xDeathCount = 0): ConsumeMessage {
  return {
    content: Buffer.from(JSON.stringify(content)),
    properties: {
      headers: xDeathCount ? { 'x-death': [{ count: xDeathCount }] } : {},
    },
    fields: {},
  } as unknown as ConsumeMessage;
}

describe('ConsumerService', () => {
  let service: ConsumerService;
  let consumer: { consume: jest.Mock; ack: jest.Mock; nack: jest.Mock };
  let publisher: { publish: jest.Mock };

  const validMessage = {
    id: 'test-uuid',
    timestamp: '2024-01-01T00:00:00.000Z',
    payload: { text: 'hello' },
  };

  beforeEach(async () => {
    consumer = {
      consume: jest.fn().mockResolvedValue(undefined),
      ack: jest.fn(),
      nack: jest.fn(),
    };
    publisher = { publish: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsumerService,
        { provide: RABBITMQ_CONSUMER, useValue: consumer },
        { provide: RABBITMQ_PUBLISHER, useValue: publisher },
        { provide: MESSAGE_PROCESSOR, useValue: { process: jest.fn().mockResolvedValue(undefined) } },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, def?: string) => {
              const map: Record<string, string> = {
                QUEUE_MESSAGES: 'messages.queue',
                EXCHANGE_NOTIFICATIONS: 'notifications.exchange',
                MAX_RETRIES: '3',
              };
              return map[key] ?? def;
            }),
          },
        },
      ],
    }).compile();

    service = module.get(ConsumerService);
  });

  it('acks and publishes notification for a valid message', async () => {
    const msg = makeMockMsg(validMessage);
    await service.handleMessage(msg);

    expect(consumer.ack).toHaveBeenCalledWith(msg);
    expect(publisher.publish).toHaveBeenCalledWith(
      'notifications.exchange',
      'notifications',
      expect.objectContaining({ messageId: validMessage.id }),
    );
    expect(consumer.nack).not.toHaveBeenCalled();
  });

  it('nacks (no requeue) when processing throws', async () => {
    publisher.publish.mockRejectedValueOnce(new Error('notification broker down'));
    const msg = makeMockMsg(validMessage);

    await service.handleMessage(msg);

    expect(consumer.nack).toHaveBeenCalledWith(msg, false);
    expect(consumer.ack).not.toHaveBeenCalled();
  });

  it('acks and discards malformed JSON without crashing', async () => {
    const msg = {
      content: Buffer.from('{bad json'),
      properties: { headers: {} },
      fields: {},
    } as unknown as ConsumeMessage;

    await service.handleMessage(msg);

    expect(consumer.ack).toHaveBeenCalledWith(msg);
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('acks and discards message that exceeded max retries', async () => {
    const msg = makeMockMsg(validMessage, 3);
    await service.handleMessage(msg);

    expect(consumer.ack).toHaveBeenCalledWith(msg);
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('registers consumer on module init', async () => {
    await service.onModuleInit();
    expect(consumer.consume).toHaveBeenCalledWith('messages.queue', expect.any(Function));
  });
});
