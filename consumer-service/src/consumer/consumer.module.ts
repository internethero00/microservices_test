import { Module } from '@nestjs/common';
import { RabbitmqModule } from '../rabbitmq/rabbitmq.module';
import { ConsumerService } from './consumer.service';
import { DefaultMessageProcessor } from './default-message-processor';
import { MESSAGE_PROCESSOR } from './message-processor.interface';

@Module({
  imports: [RabbitmqModule],
  providers: [
    ConsumerService,
    { provide: MESSAGE_PROCESSOR, useClass: DefaultMessageProcessor },
  ],
})
export class ConsumerModule {}
