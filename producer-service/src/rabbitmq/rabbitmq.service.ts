import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqplib from 'amqplib';

@Injectable()
export class RabbitmqService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitmqService.name);
  private connection: amqplib.ChannelModel | null = null;
  private channel: amqplib.Channel | null = null;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    await this.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.close();
  }

  private async connect(maxAttempts = 5): Promise<void> {
    const url = this.config.get<string>('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672');

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        this.connection = await amqplib.connect(url);
        this.channel = await this.connection.createChannel();
        await this.assertExchanges();
        this.logger.log('Connected to RabbitMQ');

        this.connection.on('error', (err) =>
          this.logger.error('RabbitMQ connection error', err.message),
        );
        this.connection.on('close', () =>
          this.logger.warn('RabbitMQ connection closed'),
        );
        return;
      } catch (err) {
        const delay = Math.min(1000 * 2 ** (attempt - 1), 30_000);
        const message = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Connect attempt ${attempt}/${maxAttempts} failed: ${message}. Retrying in ${delay}ms`,
        );
        if (attempt === maxAttempts) throw err;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  private async assertExchanges(): Promise<void> {
    if (!this.channel) throw new Error('RabbitMQ channel not available');
    const exchange = this.config.get<string>('EXCHANGE_MESSAGES', 'messages.exchange');
    await this.channel.assertExchange(exchange, 'direct', { durable: true });
  }

  async publish(exchange: string, routingKey: string, data: object): Promise<void> {
    if (!this.channel) throw new Error('RabbitMQ channel not available');

    const content = Buffer.from(JSON.stringify(data));
    const published = this.channel.publish(exchange, routingKey, content, {
      persistent: true,
      contentType: 'application/json',
    });

    if (!published) throw new Error('Message not published — channel write buffer is full');
  }

  private async close(): Promise<void> {
    try {
      await this.channel?.close();
      await this.connection?.close();
    } catch {
      // ignore errors on shutdown
    }
  }
}
