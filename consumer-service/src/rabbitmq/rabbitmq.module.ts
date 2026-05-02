import { Module } from '@nestjs/common';
import { RabbitmqService } from './rabbitmq.service';
import { RABBITMQ_CONSUMER, RABBITMQ_PUBLISHER } from './rabbitmq.interfaces';

@Module({
  providers: [
    RabbitmqService,
    { provide: RABBITMQ_CONSUMER, useExisting: RabbitmqService },
    { provide: RABBITMQ_PUBLISHER, useExisting: RabbitmqService },
  ],
  exports: [RABBITMQ_CONSUMER, RABBITMQ_PUBLISHER],
})
export class RabbitmqModule {}
