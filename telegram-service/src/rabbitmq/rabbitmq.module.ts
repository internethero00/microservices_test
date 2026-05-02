import { Module } from '@nestjs/common';
import { RabbitmqService } from './rabbitmq.service';
import { RABBITMQ_CONSUMER } from './rabbitmq.interfaces';

@Module({
  providers: [
    RabbitmqService,
    { provide: RABBITMQ_CONSUMER, useExisting: RabbitmqService },
  ],
  exports: [RABBITMQ_CONSUMER],
})
export class RabbitmqModule {}
