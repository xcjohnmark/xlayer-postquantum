/**
 * The recovery key's work, away from the page: making its public half and signing with it take seconds of solid hashing
 * on a phone, which would freeze whatever is on screen. The secret comes from the page and goes nowhere else, and the
 * worker ends with its answer (recoveryKey.ts).
 */
import { type Answer, type Job, work } from "./recoveryWork";

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<Job>) => void) | null;
  postMessage(answer: Answer): void;
};
scope.onmessage = (e) => scope.postMessage(work(e.data));
