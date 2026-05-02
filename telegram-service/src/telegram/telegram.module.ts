import { Module } from '@nestjs/common';
import axios from 'axios';
import { RabbitmqModule } from '../rabbitmq/rabbitmq.module';
import { TelegramController } from './telegram.controller';
import { TelegramService } from './telegram.service';
import { HTTP_CLIENT } from './http-client.interface';

@Module({
  imports: [RabbitmqModule],
  controllers: [TelegramController],
  providers: [
    TelegramService,
    {
      provide: HTTP_CLIENT,
      useValue: { post: (url: string, data: unknown) => axios.post(url, data) },
    },
  ],
})
export class TelegramModule {}
