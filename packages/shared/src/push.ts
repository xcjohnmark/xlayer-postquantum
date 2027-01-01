/** Turning notices on for one device (technical.md §12.10). */

import * as v from "valibot";
import { Addr } from "./relay";

const b64u = (length: number) => v.pipe(v.string(), v.regex(new RegExp(`^[A-Za-z0-9_-]{${length}}$`)));

export const PushOnSchema = v.object({
  /** Must be the account that is signed in, so an old session can't take over a new account's device. */
  account: Addr,
  endpoint: v.pipe(v.string(), v.maxLength(1_000)),
  p256dh: b64u(87),
  auth: b64u(22),
  incoming: v.boolean(),
  outgoing: v.boolean(),
});
export type PushOn = v.InferInput<typeof PushOnSchema>;
/** Whoever knows the device's push address can stop it: only that browser and Pouch do. */
export const PushOffSchema = v.object({ endpoint: v.pipe(v.string(), v.maxLength(1_000)) });
/** Null while the server has no key to send with. */
export const PushKeySchema = v.object({ publicKey: v.nullable(b64u(87)) });
