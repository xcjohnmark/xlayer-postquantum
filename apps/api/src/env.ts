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

/** The parts of a Durable Object binding this Worker uses. */
export interface Objects {
  idFromName(name: string): unknown;
  get(id: never): { fetch(request: Request): Promise<Response> };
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
  /** How many checkouts one business can make in a minute. */
  SELLERS?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  /** Does the API's work, and the timed work (index.ts). */
  DESK: Objects;
  CLOCK: Objects;
  /** The one object that sends every transaction (sender.ts). */
  SENDER: Objects;
  /** One object for each payment request (requests.ts). */
  REQUESTS: Objects;
  /** Signs notices for browsers' push services. Without the pair, nobody is offered notices. */
  VAPID_PUBLIC_KEY?: string;
  // secrets
  RELAYER_PRIVATE_KEY: string;
  VAPID_PRIVATE_KEY?: string;
  /** The signing secrets of businesses' webhooks follow from this. Without it, none are offered. */
  WEBHOOK_SECRET?: string;
}
