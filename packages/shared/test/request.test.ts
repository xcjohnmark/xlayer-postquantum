import * as v from "valibot";
import { type Hex, toHex } from "viem";
import { beforeAll, describe, expect, it } from "vitest";
import {
  type Address,
  AMOUNT,
  ANY_DOLLAR,
  accountAddress,
  CASH,
  canPayRequest,
  FACTORY_ADDRESS,
  hashPayment,
  IMPLEMENTATION_ADDRESS,
  keyHash,
  matchRequest,
  noteHash,
  type PaymentRequest,
  requestId,
  requestIsGenuine,
  requestPaymentId,
  requestStatus,
  type SignedRequest,
  SignedRequestSchema,
  STOCKS,
  signerFromSeed,
  signRequest,
  toWire,
} from "../src/index";

const key = signerFromSeed(new Uint8Array(32).fill(7));
const thief = signerFromSeed(new Uint8Array(32).fill(8));
const recoveryHash: Hex = `0x${"0a".repeat(32)}`;
const at = (k: typeof key) =>
  accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, keyHash(k.publicKey), recoveryHash).toLowerCase() as Address;
const PAYER: Address = `0x${"ab".repeat(20)}`;
const note = "Lunch on Friday 🍜";

const make = (k: typeof key, over: Partial<PaymentRequest> = {}): SignedRequest => {
  const request: PaymentRequest = {
    salt: `0x${"01".repeat(32)}`,
    recipient: at(k),
    amountType: AMOUNT.fixedUsd,
    usdMicros: 12_500_000n,
    rawAmount: 0n,
    receiveTokens: ANY_DOLLAR,
    reference: noteHash(note),
    expiry: 2_000_000_000n,
    reusable: false,
    acceptStockWhenClosed: false,
    ...over,
  };
  return {
    request,
    note,
    recoveryHash,
    publicKey: toHex(k.publicKey),
    signature: signRequest(k, request),
  } as SignedRequest;
};

/** Its first digit changed, whatever it was: signatures are random, so a fixed byte could already be there. */
const flipped = (sig: Hex): Hex => `0x${sig[2] === "0" ? "1" : "0"}${sig.slice(3)}`;

describe("a payment request", () => {
  let good: SignedRequest;
  let id: Hex;
  beforeAll(() => {
    good = make(key);
    id = requestId(good.request);
  });

  it("survives the trip to the server and back, and is accepted", () => {
    const back = v.parse(SignedRequestSchema, JSON.parse(toWire(good)));
    expect(back).toEqual(good);
    expect(requestIsGenuine(id, back, null)).toBe(true);
    expect(requestIsGenuine(id, back, keyHash(key.publicKey))).toBe(true);
  });

  it("TC12.1 is refused if anything in it was changed", () => {
    const { request } = good;
    const changes: SignedRequest[] = [
      { ...good, request: { ...request, usdMicros: 12_500_001n } },
      { ...good, request: { ...request, recipient: PAYER } },
      { ...good, request: { ...request, expiry: request.expiry + 1n } },
      { ...good, request: { ...request, reusable: true } },
      { ...good, request: { ...request, receiveTokens: [CASH.usdc] } },
      { ...good, note: "Rent" },
      { ...good, signature: flipped(good.signature) },
      { ...good, publicKey: toHex(thief.publicKey) },
      { ...good, recoveryHash: `0x${"0b".repeat(32)}` },
    ];
    for (const c of changes) {
      expect(requestIsGenuine(id, c, null)).toBe(false);
      // The link's own ID is recomputed too, so a matching new ID needs a new signature.
      if (requestId(c.request) !== id) expect(requestIsGenuine(requestId(c.request), c, null)).toBe(false);
    }
  });

  it("can't be swapped by the server for a thief's own, properly signed request", () => {
    const theirs = make(thief);
    expect(requestIsGenuine(requestId(theirs.request), theirs, null)).toBe(true);
    expect(requestIsGenuine(id, theirs, null)).toBe(false);
  });

  it("stops working when the account's key has been replaced", () => {
    expect(requestIsGenuine(id, good, keyHash(thief.publicKey))).toBe(false);
  });

  it("signs something no account would accept as an instruction to pay", () => {
    const p = {
      token: CASH.usdc,
      to: PAYER,
      amount: 1n,
      fee: 0n,
      feeTo: PAYER,
      paymentId: id,
      nonce: 0n,
      deadline: 1n,
    };
    expect(hashPayment(good.request.recipient, p)).not.toBe(id);
  });

  it("3.4.2 matches only the payment it asks for", () => {
    const r = good.request;
    const p = {
      token: CASH.usdg,
      to: r.recipient,
      amount: 12_500_000n,
      paymentId: requestPaymentId(id, r, PAYER, 3n),
      nonce: 3n,
    };
    expect(matchRequest(p, id, r, PAYER)).toBe(true);
    expect(matchRequest({ ...p, amount: 12_499_999n }, id, r, PAYER)).toBe(false);
    expect(matchRequest({ ...p, amount: 12_500_001n }, id, r, PAYER)).toBe(false);
    expect(matchRequest({ ...p, to: PAYER }, id, r, PAYER)).toBe(false);
    expect(matchRequest({ ...p, token: STOCKS[0]?.token as Address }, id, r, PAYER)).toBe(false);
    expect(matchRequest({ ...p, paymentId: id }, id, r, PAYER)).toBe(false);
    const open = make(key, { amountType: AMOUNT.open, usdMicros: 0n, reusable: true }).request;
    const oid = requestId(open);
    const q = { ...p, amount: 5n, paymentId: requestPaymentId(oid, open, PAYER, 3n) };
    expect(matchRequest(q, oid, open, PAYER)).toBe(true);
    expect(matchRequest({ ...q, amount: 0n }, oid, open, PAYER)).toBe(false);
    expect(matchRequest({ ...q, nonce: 4n }, oid, open, PAYER)).toBe(false);
  });

  it("one-time requests give everyone one payment ID; reusable ones a new one each time", () => {
    const once = (payer: Address, nonce: bigint) => requestPaymentId(id, { reusable: false }, payer, nonce);
    const many = (payer: Address, nonce: bigint) => requestPaymentId(id, { reusable: true }, payer, nonce);
    expect(once(PAYER, 1n)).toBe(once(at(key), 2n));
    expect(new Set([many(PAYER, 1n), many(PAYER, 2n), many(at(key), 1n)]).size).toBe(3);
  });

  it("knows what this version can pay, and where a request stands", () => {
    expect(canPayRequest(good.request)).toBe(true);
    expect(canPayRequest({ ...good.request, usdMicros: 250_000_001n })).toBe(false);
    expect(canPayRequest({ ...good.request, usdMicros: 0n })).toBe(false);
    expect(canPayRequest({ ...good.request, receiveTokens: [] })).toBe(false);
    expect(canPayRequest({ ...good.request, receiveTokens: [STOCKS[0]?.token as Address] })).toBe(false);
    const s = { signed: good, cancelled: false, payments: [] };
    const payments = [{ txHash: id, payer: PAYER, amount: 1n }];
    expect(requestStatus(s, 1n)).toBe("open");
    expect(requestStatus(s, good.request.expiry)).toBe("expired");
    expect(requestStatus({ ...s, cancelled: true }, 1n)).toBe("cancelled");
    expect(requestStatus({ ...s, payments, cancelled: true }, 1n)).toBe("paid");
    const reusable = { ...good, request: { ...good.request, reusable: true } };
    expect(requestStatus({ signed: reusable, payments, cancelled: false }, 1n)).toBe("open");
  });
});
