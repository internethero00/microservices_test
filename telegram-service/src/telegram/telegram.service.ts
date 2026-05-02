import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RABBITMQ_CONSUMER, IRabbitmqConsumer } from '../rabbitmq/rabbitmq.interfaces';
import { HTTP_CLIENT, IHttpClient } from './http-client.interface';
import { SendNotificationDto } from './dto/send-notification.dto';

@Injectable()
export class TelegramService implements OnModuleInit {
  private readonly logger = new Logger(TelegramService.name);
  private readonly apiBase: string;
  private readonly chatId: string;

  constructor(
    @Inject(RABBITMQ_CONSUMER) private readonly rabbitmq: IRabbitmqConsumer,
    @Inject(HTTP_CLIENT) private readonly httpClient: IHttpClient,
    private readonly config: ConfigService,
  ) {
    const token = config.get<string>('TELEGRAM_BOT_TOKEN', '');
    this.apiBase = `https://api.telegram.org/bot${token}`;
    this.chatId = config.get<string>('TELEGRAM_CHAT_ID', '');
  }

  async onModuleInit(): Promise<void> {
    const queue = this.config.get<string>('QUEUE_NOTIFICATIONS', 'notifications.queue');
    await this.rabbitmq.consume(queue, (msg) => this.handleQueueMessage(msg));
    this.logger.log(`Consuming notifications from queue: ${queue}`);
  }

  async sendNotification(dto: SendNotificationDto): Promise<void> {
    await this.callTelegramApi(this.formatMessage(dto));
    this.logger.log(`Telegram notification sent for message: ${dto.messageId}`);
  }

  private async handleQueueMessage(msg: import('amqplib').ConsumeMessage): Promise<void> {
    let dto: SendNotificationDto;
    try {
      dto = JSON.parse(msg.content.toString()) as SendNotificationDto;
    } catch {
      this.logger.error('Malformed notification message — discarding');
      this.rabbitmq.ack(msg);
      return;
    }

    try {
      await this.sendNotification(dto);
      this.rabbitmq.ack(msg);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to send Telegram notification: ${message}`);
      this.rabbitmq.nack(msg, false);
    }
  }

  private async callTelegramApi(text: string): Promise<void> {
    await this.httpClient.post(`${this.apiBase}/sendMessage`, {
      chat_id: this.chatId,
      text,
      parse_mode: 'Markdown',
    });
  }

  private formatMessage(dto: SendNotificationDto): string {
    return (
      `*New Notification*\n` +
      `ID: \`${dto.messageId}\`\n` +
      `Time: ${dto.timestamp}\n` +
      `Content: ${dto.text}`
    );
  }
}
