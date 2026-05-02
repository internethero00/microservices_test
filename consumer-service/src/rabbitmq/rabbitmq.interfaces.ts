import { ConsumeMessage } from 'amqplib';

export const RABBITMQ_CONSUMER = Symbol('IRabbitmqConsumer');
export const RABBITMQ_PUBLISHER = Symbol('IRabbitmqPublisher');

export interface IRabbitmqPublisher {
  publish(exchange: string, routingKey: string, data: object): Promise<void>;
}

export interface IRabbitmqConsumer {
  consume(queue: string, handler: (msg: ConsumeMessage) => Promise<void>): Promise<void>;
  ack(msg: ConsumeMessage): void;
  nack(msg: ConsumeMessage, requeue?: boolean): void;
}
