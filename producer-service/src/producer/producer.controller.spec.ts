import { Test, TestingModule } from '@nestjs/testing';
import { ProducerController } from './producer.controller';
import { ProducerService } from './producer.service';

const mockMessage = {
  id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
  timestamp: '2024-01-01T00:00:00.000Z',
  payload: { text: 'test' },
};

describe('ProducerController', () => {
  let controller: ProducerController;
  let service: jest.Mocked<ProducerService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProducerController],
      providers: [
        {
          provide: ProducerService,
          useValue: { sendMessage: jest.fn().mockResolvedValue(mockMessage) },
        },
      ],
    }).compile();

    controller = module.get(ProducerController);
    service = module.get(ProducerService);
  });

  it('delegates to ProducerService and returns its result', async () => {
    const dto = { payload: { text: 'test' } };
    const result = await controller.send(dto);

    expect(service.sendMessage).toHaveBeenCalledWith(dto);
    expect(result).toEqual(mockMessage);
  });
});
