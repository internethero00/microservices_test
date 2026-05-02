export interface IncomingMessage {
  id: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

export interface Notification {
  messageId: string;
  text: string;
  timestamp: string;
}
