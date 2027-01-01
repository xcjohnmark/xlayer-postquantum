/**
 * The one place that sends the relayer's transactions (technical.md §12.1). X Layer takes a wallet's transactions in the
 * order of their numbers, so two payments that arrive together must not get the same number, and one that is lost would
 * hold up every later one. This Durable Object runs once for the whole relayer: it sends one at a time, remembers each
 * transaction until X Layer has included it, and sends it again if it was dropped.
 */

import { type Address, XLAYER_CHAIN_ID } from "@app/shared";
import { BaseError, createPublicClient, type Hex, http, keccak256, RpcRequestError } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { Env } from "./env";

export interface Outgoing {
  to: Address;
  data: Hex;
  /** The gas limit, as a decimal string. */
  gas: string;
}
/** refused: X Layer said no, so nothing was sent. unsure: it may have been sent. */
export type SendResult = { txHash: Hex } | { failed: "refused" | "unsure" };

interface Waiting {
  nonce: number;
  raw: Hex;
  since: number;
}
interface State {
  storage: {
    get<T>(key: string): Promise<T | undefined>;
    put<T>(key: string, value: T): Promise<void>;
    setAlarm(at: number): Promise<void>;
  };
}

const SOON = 5_000;
const LATER = 60_000;
/** Sent this recently, it is probably just about to be included. */
const FRESH = 4_000;
/** Only the network's current fee is charged. The room above it keeps a transaction valid if the fee rises. */
const FEE_ROOM = 10n;

const says = (e: unknown, words: RegExp) => e instanceof BaseError && words.test(`${e.details} ${e.message}`);
const answered = (e: unknown) => e instanceof BaseError && !!e.walk((x) => x instanceof RpcRequestError);

export class Sender {
  private line: Promise<unknown> = Promise.resolve();
  private readonly relayer;
  private readonly client;

  constructor(
    private readonly state: State,
    env: Pick<Env, "RPC_URL" | "RELAYER_PRIVATE_KEY">,
  ) {
    this.relayer = privateKeyToAccount(env.RELAYER_PRIVATE_KEY as Hex);
    // No silent retries: after a retry, a refusal could mean that the first try had worked.
    this.client = createPublicClient({ transport: http(env.RPC_URL, { timeout: 10_000, retryCount: 0 }) });
  }

  /** Reached only through the Worker's own binding, never from the internet. A GET asks for the relayer's address. */
  async fetch(request: Request): Promise<Response> {
    if (request.method === "GET") return Response.json({ address: this.relayer.address });
    const tx = (await request.json()) as Outgoing;
    return Response.json(await this.inTurn(() => this.send(tx)));
  }

  async alarm(): Promise<void> {
    await this.inTurn(async () => {
      const waiting = await this.stillWaiting().catch(() => this.waiting());
      await this.resend(waiting);
      await this.keep(waiting);
    });
  }

  /** One at a time, even across the waits inside. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const mine = this.line.then(work);
    this.line = mine.catch(() => undefined);
    return mine;
  }

  private waiting = async () => (await this.state.storage.get<Waiting[]>("waiting")) ?? [];

  private async keep(waiting: Waiting[]): Promise<void> {
    await this.state.storage.put("waiting", waiting);
    const [oldest] = waiting;
    if (oldest) {
      const now = Date.now();
      await this.state.storage.setAlarm(now + (now - oldest.since < LATER ? SOON : LATER));
    }
  }

  private count = (blockTag: "latest" | "pending") =>
    this.client.getTransactionCount({ address: this.relayer.address, blockTag });

  private async stillWaiting(): Promise<Waiting[]> {
    const [included, waiting] = await Promise.all([this.count("latest"), this.waiting()]);
    return waiting.filter((w) => w.nonce >= included);
  }

  /** The same signed bytes, so this can never send anything twice. */
  private async resend(waiting: readonly Waiting[]): Promise<void> {
    for (const w of waiting) {
      if (Date.now() - w.since < FRESH) continue;
      await this.client.sendRawTransaction({ serializedTransaction: w.raw }).catch(() => undefined);
    }
  }

  private async send(tx: Outgoing, again = true): Promise<SendResult> {
    let waiting: Waiting[];
    let nonce: number;
    let raw: Hex;
    try {
      const [left, pending, block] = await Promise.all([
        this.stillWaiting(),
        this.count("pending"),
        this.client.getBlock(),
      ]);
      waiting = left;
      nonce = Math.max(pending, ...waiting.map((w) => w.nonce + 1));
      const maxPriorityFeePerGas = 1n;
      raw = await this.relayer.signTransaction({
        type: "eip1559",
        chainId: XLAYER_CHAIN_ID,
        nonce,
        to: tx.to,
        data: tx.data,
        gas: BigInt(tx.gas),
        maxFeePerGas: (block.baseFeePerGas ?? 0n) * FEE_ROOM + maxPriorityFeePerGas,
        maxPriorityFeePerGas,
      });
    } catch {
      return { failed: "refused" };
    }
    await this.resend(waiting);
    // Remembered before it is sent, so a crash in between can't lose it.
    await this.keep([...waiting, { nonce, raw, since: Date.now() }]);
    try {
      await this.client.sendRawTransaction({ serializedTransaction: raw });
    } catch (e) {
      if (says(e, /already (known|imported)|known transaction/i)) return { txHash: keccak256(raw) };
      // No answer: it may be on its way. It stays remembered, and is sent again until it is included.
      if (!answered(e)) return { failed: "unsure" };
      // X Layer said no, so the number is free again.
      await this.keep(waiting);
      if (again && says(e, /nonce too low|replacement/i)) return this.send(tx, false);
      return { failed: says(e, /insufficient funds|underpriced|fee|intrinsic|gas/i) ? "refused" : "unsure" };
    }
    return { txHash: keccak256(raw) };
  }
}
