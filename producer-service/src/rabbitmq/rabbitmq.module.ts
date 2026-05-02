import { Module } from '@nestjs/common';
import { RabbitmqService } from './rabbitmq.service';
import { RABBITMQ_PUBLISHER } from './rabbitmq.interfaces';

@Module({
  providers: [
    RabbitmqService,
    { provide: RABBITMQ_PUBLISHER, useExisting: RabbitmqService },
  ],
  exports: [RABBITMQ_PUBLISHER],
})
export class RabbitmqModule {}
