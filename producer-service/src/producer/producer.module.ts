import { Module } from '@nestjs/common';
import { RabbitmqModule } from '../rabbitmq/rabbitmq.module';
import { ProducerController } from './producer.controller';
import { ProducerService } from './producer.service';

@Module({
  imports: [RabbitmqModule],
  controllers: [ProducerController],
  providers: [ProducerService],
})
export class ProducerModule {}
