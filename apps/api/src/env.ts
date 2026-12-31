export interface Env {
  /** The wallet's origin: the only one browsers may call from. */
  APP_ORIGIN: string;
  RPC_URL: string;
  /** Who receives Pouch's 0.5% fee. */
  FEE_TO: string;
  LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  /** The one object that sends every transaction (sender.ts). */
  SENDER: { idFromName(name: string): unknown; get(id: never): { fetch(request: Request): Promise<Response> } };
  /** One object for each payment request (requests.ts). */
  REQUESTS: { idFromName(name: string): unknown; get(id: never): { fetch(request: Request): Promise<Response> } };
  // secrets
  RELAYER_PRIVATE_KEY: string;
}
