/** The parts of Cloudflare's D1 this Worker uses. */
export interface Statement {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface Database {
  prepare(sql: string): Statement;
  /** All of them or none. */
  batch(statements: Statement[]): Promise<unknown>;
}

export interface Env {
  DB: Database;
  /** The block the factory was deployed in. Empty until then, and nothing is indexed. */
  INDEX_FROM: string;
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
  /** Signs notices for browsers' push services. Without the pair, nobody is offered notices. */
  VAPID_PUBLIC_KEY?: string;
  // secrets
  RELAYER_PRIVATE_KEY: string;
  VAPID_PRIVATE_KEY?: string;
}
