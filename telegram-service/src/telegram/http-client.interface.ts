export const HTTP_CLIENT = Symbol('IHttpClient');

export interface IHttpClient {
  post(url: string, data: unknown): Promise<unknown>;
}
