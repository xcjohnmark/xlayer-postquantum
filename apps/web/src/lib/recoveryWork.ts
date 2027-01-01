import { recoveryFromSeed, signRecoveryDigest } from "@app/shared";
import { bytesToHex, type Hex } from "viem";

export interface Job {
  seed: Uint8Array;
  digest?: Hex;
}
export interface Answer {
  publicKey: Hex;
  /** Only when there was a digest to sign. */
  signature?: Hex;
}

export function work({ seed, digest }: Job): Answer {
  const key = recoveryFromSeed(seed);
  const answer = {
    publicKey: bytesToHex(key.publicKey),
    ...(digest ? { signature: signRecoveryDigest(key, digest) } : {}),
  };
  key.secretKey.fill(0);
  return answer;
}
