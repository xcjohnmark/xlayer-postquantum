/** Proof that something was paid: X Layer's own record of the payment, and nothing the caller says. */

import {
  type Address,
  accountCode,
  IMPLEMENTATION_ADDRESS,
  matchRequest,
  type PaymentRequest,
  quantumAccountAbi,
} from "@app/shared";
import { createPublicClient, type Hex, http, parseEventLogs } from "viem";
import { xlayer } from "./chain";
import type { Env } from "./env";
import { Refused } from "./http";

export interface Proof {
  txHash: Hex;
  payer: Address;
  token: Address;
  amount: string;
}

export async function provePaid(env: Env, txHash: Hex, id: Hex, r: PaymentRequest): Promise<Proof> {
  const reader = createPublicClient({ chain: xlayer(env.RPC_URL), transport: http(env.RPC_URL, { timeout: 10_000 }) });
  const receipt = await reader.getTransactionReceipt({ hash: txHash }).catch(() => {
    throw new Refused("UNCONFIRMED", "X Layer doesn't have this payment yet. Try again in a moment.", 409);
  });
  const events = parseEventLogs({ abi: quantumAccountAbi, eventName: "Paid", logs: receipt.logs });
  const paid = events.find((l) => matchRequest(l.args, id, r, l.address));
  // Any contract can log an event that looks the same. Only a Pouch account's own counts.
  const code = paid && (await reader.getCode({ address: paid.address }).catch(() => undefined));
  if (!paid || code !== accountCode(IMPLEMENTATION_ADDRESS)) {
    throw new Refused("NOT_PAID", "That transaction doesn't pay this request.");
  }
  return {
    txHash,
    payer: paid.address.toLowerCase() as Address,
    token: paid.args.token.toLowerCase() as Address,
    amount: paid.args.amount.toString(),
  };
}
