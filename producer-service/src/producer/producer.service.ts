import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import { RABBITMQ_PUBLISHER, IRabbitmqPublisher } from '../rabbitmq/rabbitmq.interfaces';
import { CreateMessageDto } from './dto/create-message.dto';
import { PublishedMessage } from './interfaces/published-message.interface';
import { ROUTING_KEYS } from './constants';

@Injectable()
export class ProducerService {
  private readonly logger = new Logger(ProducerService.name);

  constructor(
    @Inject(RABBITMQ_PUBLISHER) private readonly rabbitmq: IRabbitmqPublisher,
    private readonly config: ConfigService,
  ) {}

  async sendMessage(dto: CreateMessageDto): Promise<PublishedMessage> {
    const message: PublishedMessage = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      payload: dto.payload,
    };

    const exchange = this.config.get<string>('EXCHANGE_MESSAGES', 'messages.exchange');
    await this.rabbitmq.publish(exchange, ROUTING_KEYS.MESSAGES, message);

    this.logger.log(`Message published: id=${message.id}`);
    return message;
  }
}
