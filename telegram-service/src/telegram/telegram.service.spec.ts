import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { ConsumeMessage } from 'amqplib';
import { TelegramService } from './telegram.service';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

function makeMsg(content: object): ConsumeMessage {
  return {
    content: Buffer.from(JSON.stringify(content)),
    properties: { headers: {} },
    fields: {},
  } as unknown as ConsumeMessage;
}

const validDto = {
  messageId: 'msg-123',
  text: 'Order processed',
  timestamp: '2024-01-01T00:00:00.000Z',
};

describe('TelegramService', () => {
  let service: TelegramService;
  let rabbitmq: jest.Mocked<RabbitmqService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TelegramService,
        {
          provide: RabbitmqService,
          useValue: {
            consume: jest.fn().mockResolvedValue(undefined),
            ack: jest.fn(),
            nack: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, def?: string) => {
              const map: Record<string, string> = {
                TELEGRAM_BOT_TOKEN: 'test-token',
                TELEGRAM_CHAT_ID: '12345',
                QUEUE_NOTIFICATIONS: 'notifications.queue',
              };
              return map[key] ?? def;
            }),
          },
        },
      ],
    }).compile();

    service = module.get(TelegramService);
    rabbitmq = module.get(RabbitmqService);
    mockedAxios.post = jest.fn().mockResolvedValue({ data: { ok: true } });
  });

  afterEach(() => jest.clearAllMocks());

  describe('sendNotification', () => {
    it('calls Telegram Bot API with formatted message', async () => {
      await service.sendNotification(validDto);

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://api.telegram.org/bottest-token/sendMessage',
        expect.objectContaining({
          chat_id: '12345',
          parse_mode: 'Markdown',
          text: expect.stringContaining(validDto.messageId),
        }),
      );
    });

    it('propagates Telegram API errors', async () => {
      mockedAxios.post.mockRejectedValueOnce(new Error('network error'));

      await expect(service.sendNotification(validDto)).rejects.toThrow('network error');
    });
  });

  describe('queue message handling', () => {
    it('registers consumer on module init', async () => {
      await service.onModuleInit();
      expect(rabbitmq.consume).toHaveBeenCalledWith(
        'notifications.queue',
        expect.any(Function),
      );
    });

    it('acks after successful Telegram send (via queue)', async () => {
      await service.onModuleInit();
      const handler = (rabbitmq.consume as jest.Mock).mock.calls[0][1];

      const msg = makeMsg(validDto);
      await handler(msg);

      expect(rabbitmq.ack).toHaveBeenCalledWith(msg);
    });

    it('nacks when Telegram API fails (via queue)', async () => {
      mockedAxios.post.mockRejectedValueOnce(new Error('timeout'));
      await service.onModuleInit();
      const handler = (rabbitmq.consume as jest.Mock).mock.calls[0][1];

      const msg = makeMsg(validDto);
      await handler(msg);

      expect(rabbitmq.nack).toHaveBeenCalledWith(msg, false);
    });

    it('acks and discards malformed queue message', async () => {
      await service.onModuleInit();
      const handler = (rabbitmq.consume as jest.Mock).mock.calls[0][1];

      const msg = {
        content: Buffer.from('{bad'),
        properties: { headers: {} },
        fields: {},
      } as unknown as ConsumeMessage;
      await handler(msg);

      expect(rabbitmq.ack).toHaveBeenCalledWith(msg);
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });
  });
});
