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
        await this.channel.prefetch(1);
        await this.setupTopology();
        this.logger.log('Connected to RabbitMQ');

        this.connection.on('error', (err) =>
          this.logger.error('RabbitMQ connection error', err.message),
        );
        return;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const delay = Math.min(1000 * 2 ** (attempt - 1), 30_000);
        this.logger.warn(
          `Connect attempt ${attempt}/${maxAttempts} failed: ${message}. Retrying in ${delay}ms`,
        );
        if (attempt === maxAttempts) throw err;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  private async setupTopology(): Promise<void> {
    const exchange = this.config.get<string>('EXCHANGE_NOTIFICATIONS', 'notifications.exchange');
    const queue = this.config.get<string>('QUEUE_NOTIFICATIONS', 'notifications.queue');

    await this.channel.assertExchange(exchange, 'direct', { durable: true });
    await this.channel.assertQueue(queue, { durable: true });
    await this.channel.bindQueue(queue, exchange, 'notifications');
  }

  async consume(
    queue: string,
    handler: (msg: amqplib.ConsumeMessage) => Promise<void>,
  ): Promise<void> {
    await this.channel.consume(
      queue,
      async (msg) => {
        if (msg) await handler(msg);
      },
      { noAck: false },
    );
  }

  ack(msg: amqplib.ConsumeMessage): void {
    this.channel?.ack(msg);
  }

  nack(msg: amqplib.ConsumeMessage, requeue = false): void {
    this.channel?.nack(msg, false, requeue);
  }

  private async close(): Promise<void> {
    try {
      await this.channel?.close();
      await this.connection?.close();
    } catch {
      // ignore
    }
  }
}
