import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { PublishedMessage } from './interfaces/published-message.interface';

@Injectable()
export class ProducerService {
  private readonly logger = new Logger(ProducerService.name);

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly config: ConfigService,
  ) {}

  async sendMessage(dto: CreateMessageDto): Promise<PublishedMessage> {
    const message: PublishedMessage = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      payload: dto.payload,
    };

    const exchange = this.config.get<string>('EXCHANGE_MESSAGES', 'messages.exchange');
    await this.rabbitmq.publish(exchange, 'messages', message);

    this.logger.log(`Message published: id=${message.id}`);
    return message;
  }
}
