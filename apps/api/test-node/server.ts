import type { Env } from "../src/env";
import worker, { Clock, Desk } from "../src/index";

/** What a test sets up. The two objects that do the work are added here. */
export type Setup = Omit<Env, "DESK" | "CLOCK">;

/** The whole server as Cloudflare would bind it: the front, and the objects behind it. */
export function whole(setup: Setup): Env {
  const env = setup as Env;
  return {
    ...env,
    DESK: { idFromName: () => "", get: () => new Desk(null, env) },
    CLOCK: { idFromName: () => "", get: () => new Clock(null, env) },
  };
}
export const serve = (request: Request, setup: Setup) => worker.fetch(request, whole(setup));
