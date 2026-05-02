import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqplib from 'amqplib';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';

interface IncomingMessage {
  id: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

interface Notification {
  messageId: string;
  text: string;
  timestamp: string;
}

@Injectable()
export class ConsumerService implements OnModuleInit {
  private readonly logger = new Logger(ConsumerService.name);
  private readonly maxRetries: number;

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly config: ConfigService,
  ) {
    this.maxRetries = parseInt(config.get('MAX_RETRIES', '3'), 10);
  }

  async onModuleInit(): Promise<void> {
    const queue = this.config.get<string>('QUEUE_MESSAGES', 'messages.queue');
    await this.rabbitmq.consume(queue, (msg) => this.handleMessage(msg));
    this.logger.log(`Consuming from queue: ${queue}`);
  }

  async handleMessage(msg: amqplib.ConsumeMessage): Promise<void> {
    const retryCount = this.getRetryCount(msg);

    if (retryCount >= this.maxRetries) {
      this.logger.error(
        `Message discarded after ${retryCount} retries: ${msg.content.toString().slice(0, 120)}`,
      );
      this.rabbitmq.ack(msg);
      return;
    }

    let data: IncomingMessage;
    try {
      data = JSON.parse(msg.content.toString()) as IncomingMessage;
    } catch {
      this.logger.error('Malformed message — discarding');
      this.rabbitmq.ack(msg);
      return;
    }

    try {
      await this.process(data);
      await this.forwardNotification(data);
      this.rabbitmq.ack(msg);
      this.logger.log(`Message processed: id=${data.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Processing failed (attempt ${retryCount + 1}/${this.maxRetries}): ${message}`,
      );
      this.rabbitmq.nack(msg, false);
    }
  }

  private async process(data: IncomingMessage): Promise<void> {
    this.logger.log(`Processing id=${data.id} payload=${JSON.stringify(data.payload)}`);
  }

  private async forwardNotification(data: IncomingMessage): Promise<void> {
    const exchange = this.config.get<string>('EXCHANGE_NOTIFICATIONS', 'notifications.exchange');
    const notification: Notification = {
      messageId: data.id,
      text: `Processed: ${JSON.stringify(data.payload)}`,
      timestamp: new Date().toISOString(),
    };
    await this.rabbitmq.publish(exchange, 'notifications', notification);
  }

  private getRetryCount(msg: amqplib.ConsumeMessage): number {
    const xDeath = msg.properties?.headers?.['x-death'];
    if (!Array.isArray(xDeath) || xDeath.length === 0) return 0;
    return xDeath.reduce((sum: number, entry: { count?: number }) => sum + (entry.count ?? 0), 0);
  }
}
