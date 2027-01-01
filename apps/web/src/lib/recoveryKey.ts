import { type Hex, keccak256 } from "viem";
import { type Answer, type Job, work } from "./recoveryWork";

/** In a worker, so the page never freezes. On the page itself where a worker can't start, which only takes longer. */
async function away(job: Job): Promise<Answer> {
  let worker: Worker | undefined;
  try {
    const w = new Worker(new URL("./recovery.worker.ts", import.meta.url), { type: "module" });
    worker = w;
    return await new Promise<Answer>((done, fail) => {
      w.onmessage = (e: MessageEvent<Answer>) => done(e.data);
      w.onerror = fail;
      w.postMessage(job);
    });
  } catch {
    return work(job);
  } finally {
    worker?.terminate();
  }
}

/** What an account stores of its recovery code. */
export const recoveryHashOf = async (seed: Uint8Array): Promise<Hex> => keccak256((await away({ seed })).publicKey);

export async function signWithRecovery(seed: Uint8Array, digest: Hex): Promise<Required<Answer>> {
  const { publicKey, signature } = await away({ seed, digest });
  if (!signature) throw new Error("nothing was signed");
  return { publicKey, signature };
}
