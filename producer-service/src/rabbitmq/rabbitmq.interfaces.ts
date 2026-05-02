export const RABBITMQ_PUBLISHER = Symbol('IRabbitmqPublisher');

export interface IRabbitmqPublisher {
  publish(exchange: string, routingKey: string, data: object): Promise<void>;
}
