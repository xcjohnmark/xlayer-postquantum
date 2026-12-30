export interface Env {
  /** The wallet's origin: the only one browsers may call from. */
  APP_ORIGIN: string;
  RPC_URL: string;
  /** Who receives Pouch's 0.5% fee. */
  FEE_TO: string;
  LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  // secrets
  RELAYER_PRIVATE_KEY: string;
}
