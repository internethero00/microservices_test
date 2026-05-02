export interface PublishedMessage {
  id: string;
  timestamp: string;
  payload: Record<string, unknown>;
}
