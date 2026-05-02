import { Module } from '@nestjs/common';
import { RabbitmqModule } from '../rabbitmq/rabbitmq.module';
import { TelegramController } from './telegram.controller';
import { TelegramService } from './telegram.service';

@Module({
  imports: [RabbitmqModule],
  controllers: [TelegramController],
  providers: [TelegramService],
})
export class TelegramModule {}
