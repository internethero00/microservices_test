import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ProducerService } from './producer.service';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';

describe('ProducerService', () => {
  let service: ProducerService;
  let rabbitmq: jest.Mocked<RabbitmqService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProducerService,
        {
          provide: RabbitmqService,
          useValue: { publish: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('messages.exchange') },
        },
      ],
    }).compile();

    service = module.get(ProducerService);
    rabbitmq = module.get(RabbitmqService);
  });

  it('returns a message with a UUID id', async () => {
    const result = await service.sendMessage({ payload: { text: 'hi' } });

    expect(result.id).toMatch(/^[\da-f-]{36}$/);
    expect(result.payload).toEqual({ text: 'hi' });
    expect(result.timestamp).toBeDefined();
  });

  it('publishes to the configured exchange with routing key "messages"', async () => {
    const result = await service.sendMessage({ payload: { key: 'val' } });

    expect(rabbitmq.publish).toHaveBeenCalledWith('messages.exchange', 'messages', result);
  });

  it('propagates RabbitMQ publish errors', async () => {
    rabbitmq.publish.mockRejectedValueOnce(new Error('channel closed'));

    await expect(service.sendMessage({ payload: {} })).rejects.toThrow('channel closed');
  });
});
