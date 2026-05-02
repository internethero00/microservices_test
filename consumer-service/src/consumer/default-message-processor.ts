import { Injectable, Logger } from '@nestjs/common';
import { IMessageProcessor } from './message-processor.interface';
import { IncomingMessage } from './types';

@Injectable()
export class DefaultMessageProcessor implements IMessageProcessor {
  private readonly logger = new Logger(DefaultMessageProcessor.name);

  async process(data: IncomingMessage): Promise<void> {
    this.logger.log(`Processing id=${data.id} payload=${JSON.stringify(data.payload)}`);
  }
}
