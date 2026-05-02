import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqplib from 'amqplib';
import {
  RABBITMQ_CONSUMER,
  IRabbitmqConsumer,
  RABBITMQ_PUBLISHER,
  IRabbitmqPublisher,
} from '../rabbitmq/rabbitmq.interfaces';
import { MESSAGE_PROCESSOR, IMessageProcessor } from './message-processor.interface';
import { IncomingMessage, Notification } from './types';
import { ROUTING_KEYS } from './constants';

@Injectable()
export class ConsumerService implements OnModuleInit {
  private readonly logger = new Logger(ConsumerService.name);
  private readonly maxRetries: number;

  constructor(
    @Inject(RABBITMQ_CONSUMER) private readonly consumer: IRabbitmqConsumer,
    @Inject(RABBITMQ_PUBLISHER) private readonly publisher: IRabbitmqPublisher,
    @Inject(MESSAGE_PROCESSOR) private readonly processor: IMessageProcessor,
    private readonly config: ConfigService,
  ) {
    this.maxRetries = parseInt(config.get('MAX_RETRIES', '3'), 10);
  }

  async onModuleInit(): Promise<void> {
    const queue = this.config.get<string>('QUEUE_MESSAGES', 'messages.queue');
    await this.consumer.consume(queue, (msg) => this.handleMessage(msg));
    this.logger.log(`Consuming from queue: ${queue}`);
  }

  async handleMessage(msg: amqplib.ConsumeMessage): Promise<void> {
    const retryCount = this.getRetryCount(msg);

    if (retryCount >= this.maxRetries) {
      this.logger.error(
        `Message discarded after ${retryCount} retries: ${msg.content.toString().slice(0, 120)}`,
      );
      this.consumer.ack(msg);
      return;
    }

    let data: IncomingMessage;
    try {
      data = JSON.parse(msg.content.toString()) as IncomingMessage;
    } catch {
      this.logger.error('Malformed message — discarding');
      this.consumer.ack(msg);
      return;
    }

    try {
      await this.processor.process(data);
      await this.forwardNotification(data);
      this.consumer.ack(msg);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Processing failed (attempt ${retryCount + 1}/${this.maxRetries}): ${message}`,
      );
      this.consumer.nack(msg, false);
    }
  }

  private async forwardNotification(data: IncomingMessage): Promise<void> {
    const exchange = this.config.get<string>('EXCHANGE_NOTIFICATIONS', 'notifications.exchange');
    const notification: Notification = {
      messageId: data.id,
      text: `Processed: ${JSON.stringify(data.payload)}`,
      timestamp: new Date().toISOString(),
    };
    await this.publisher.publish(exchange, ROUTING_KEYS.NOTIFICATIONS, notification);
  }

  private getRetryCount(msg: amqplib.ConsumeMessage): number {
    const xDeath = msg.properties?.headers?.['x-death'];
    if (!Array.isArray(xDeath) || xDeath.length === 0) return 0;
    return xDeath.reduce((sum: number, entry: { count?: number }) => sum + (entry.count ?? 0), 0);
  }
}
