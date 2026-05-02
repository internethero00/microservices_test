import { IncomingMessage } from './types';

export const MESSAGE_PROCESSOR = Symbol('IMessageProcessor');

export interface IMessageProcessor {
  process(data: IncomingMessage): Promise<void>;
}
