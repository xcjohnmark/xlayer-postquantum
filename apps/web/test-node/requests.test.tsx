import {
  type Address,
  AMOUNT,
  ANY_DOLLAR,
  accountAddress,
  CASH,
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  keyHash,
  noteHash,
  type PaymentRequest,
  parseScanned,
  requestId,
  requestPaymentId,
  STOCKS,
  type StoredRequest,
  signerFromSeed,
  signRequest,
  toWire,
} from "@app/shared";
import jsqr from "jsqr";
import { renderToStaticMarkup } from "react-dom/server";
import { getAddress, type Hex, toHex } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RequestSummary } from "../src/app/pay-link/PayLink";
import { qrLayout } from "../src/components/QrCode";
import { standing } from "../src/components/RequestsScreen";
import { destination } from "../src/components/ScanScreen";
import * as chain from "../src/lib/chain";
import type { Order } from "../src/lib/order";
import { fromHash } from "../src/lib/paying";
import { forRequest, readRequest, stillOpen } from "../src/lib/requests";

const key = signerFromSeed(new Uint8Array(32).fill(7));
const recoveryHash: Hex = `0x${"0a".repeat(32)}`;
const recipient = accountAddress(
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  keyHash(key.publicKey),
  recoveryHash,
).toLowerCase() as Address;
const PAYER: Address = `0x${"ab".repeat(20)}`;
const request: PaymentRequest = {
  salt: `0x${"01".repeat(32)}`,
  recipient,
  amountType: AMOUNT.fixedUsd,
  usdMicros: 5_000_000n,
  rawAmount: 0n,
  receiveTokens: ANY_DOLLAR,
  reference: noteHash("Tea <b>"),
  expiry: 2_000_000_000n,
  reusable: false,
  acceptStockWhenClosed: false,
};
const id = requestId(request);
const stored = {
  signed: {
    request,
    note: "Tea <b>",
    recoveryHash,
    publicKey: toHex(key.publicKey),
    signature: signRequest(key, request),
  },
  cancelled: false,
  payments: [],
} as unknown as StoredRequest;

const serve = (s: unknown, signerHash: Hex | null = null, now = 1n) => {
  vi.stubGlobal("fetch", async () => new Response(toWire(s)));
  vi.spyOn(chain, "readKeys").mockResolvedValue(signerHash ? ({ signerHash } as chain.KeyState) : null);
  vi.spyOn(chain.client, "getBlock").mockResolvedValue({ timestamp: now } as never);
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const order = (over: object = {}): Order => ({
  kind: "payment",
  payment: {
    token: CASH.usdc,
    to: recipient,
    amount: 5_000_000n,
    fee: 25_000n,
    feeTo: PAYER,
    paymentId: `0x${"99".repeat(32)}`,
    nonce: 2n,
    deadline: 9n,
    ...over,
  },
});

describe("paying a request", () => {
  it("shows it only after checking it on this device", async () => {
    serve(stored);
    expect(await readRequest(id)).toEqual(stored);
    const altered = { ...stored, signed: { ...stored.signed, request: { ...request, recipient: PAYER } } };
    serve(altered);
    await expect(readRequest(id)).rejects.toThrow("couldn't be verified");
    // Its key has since been replaced on X Layer.
    serve(stored, `0x${"55".repeat(32)}`);
    await expect(readRequest(id)).rejects.toThrow("couldn't be verified");
  });

  it("TC12.3 stops before signing if it was paid, cancelled or has expired", async () => {
    serve(stored);
    await expect(stillOpen(id)).resolves.toBeUndefined();
    serve({ ...stored, payments: [{ txHash: id, payer: PAYER, amount: 5_000_000n }] });
    await expect(stillOpen(id)).rejects.toThrow("already paid");
    serve({ ...stored, cancelled: true });
    await expect(stillOpen(id)).rejects.toThrow("no longer open");
    serve(stored, null, request.expiry);
    await expect(stillOpen(id)).rejects.toThrow("no longer open");
  });

  it("gives the payment the request's own ID, and refuses to sign anything else", () => {
    const tied = forRequest(order(), id, request, PAYER);
    expect(tied.kind === "payment" && tied.payment.paymentId).toBe(requestPaymentId(id, request, PAYER, 2n));
    for (const wrong of [{ to: PAYER }, { amount: 4_999_999n }, { token: STOCKS[0]?.token }]) {
      expect(() => forRequest(order(wrong), id, request, PAYER)).toThrow("doesn't match");
    }
  });

  it("shows the amount, the note as plain text, and who is paid", () => {
    const html = renderToStaticMarkup(<RequestSummary stored={stored} />);
    expect(html).toMatch(/<h1[^>]*>\$5\.00<\/h1>/);
    expect(html).toContain("asks for");
    expect(html).toContain("Tea &lt;b&gt;");
    expect(html.replace(/<[^>]+>/g, "")).toContain(getAddress(recipient));
  });

  it("says where a request stands", () => {
    expect(standing(stored, 1n)).toBe("Open");
    const p = { txHash: id, payer: PAYER, amount: 1n };
    const many = { ...stored, signed: { ...stored.signed, request: { ...request, reusable: true } } } as StoredRequest;
    expect(standing({ ...many, payments: [p, p] }, 1n)).toBe("Open, paid 2 times");
    expect(standing({ ...stored, payments: [p] }, 1n)).toBe("Paid");
  });
});

describe("12.4 scan and paste", () => {
  it("our own reader reads our codes, with the symbol in the middle", () => {
    for (const text of [
      `https://usepouch.xyz/pay/${id}`,
      getAddress(recipient),
      `XKO${getAddress(recipient).slice(2)}`,
    ]) {
      const { size, modules } = qrLayout(text);
      const [cell, quiet] = [4, 4];
      const width = (size + 2 * quiet) * cell;
      const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
      const dark = (x: number, y: number) => {
        for (let i = 0; i < cell * cell; i++) {
          const [px, py] = [(x + quiet) * cell + (i % cell), (y + quiet) * cell + (i >> 2)];
          pixels.fill(0, (py * width + px) * 4, (py * width + px) * 4 + 3);
        }
      };
      for (const [x, y] of modules) dark(x, y);
      for (const [fx, fy] of [
        [0, 0],
        [size - 7, 0],
        [0, size - 7],
      ] as const) {
        for (let i = 0; i < 49; i++) {
          const [x, y] = [i % 7, (i - (i % 7)) / 7];
          const ring = x === 0 || y === 0 || x === 6 || y === 6;
          if (ring || (x > 1 && x < 5 && y > 1 && y < 5)) dark(fx + x, fy + y);
        }
      }
      expect(jsqr(pixels, width, width)?.data).toBe(text);
    }
  });

  const go = (text: string) => destination(parseScanned(text));
  const to = getAddress(PAYER);
  it("follows requests, addresses and payment links on X Layer", () => {
    expect(go(`https://usepouch.xyz/pay/${id}`)).toEqual({ go: `/pay/${id}` });
    expect(go(PAYER)).toEqual({ go: `/pay#to=${to}` });
    expect(go(`XKO${to.slice(2)}`)).toEqual({ go: `/pay#to=${to}` });
    expect(go(`ethereum:${CASH.usdc}@196/transfer?address=${PAYER}&uint256=1250000`)).toEqual({
      go: `/pay#to=${to}&usd=1.25`,
    });
    expect(go(`ethereum:${STOCKS[0]?.token}@196/transfer?address=${PAYER}`)).toEqual({ go: `/send#to=${to}` });
  });
  it("TC12.4 refuses other networks, sites, tokens and contracts", () => {
    const refused = [
      `ethereum:${PAYER}@1`,
      `ethereum:${PAYER}`,
      `https://evil.example/pay/${id}`,
      "https://usepouch.xyz/pay/abcdef123",
      `ethereum:${PAYER}@196?value=1e18`,
      `ethereum:${PAYER}@196/transfer?address=${recipient}`,
      CASH.usdc,
      `XKO${CASH.usdc.slice(2)}`,
      `XKO${PAYER}`,
      "hello",
    ];
    for (const text of refused) expect(go(text), text).toHaveProperty("no");
  });
  it("fills in only a real address and a plain dollar amount", () => {
    expect(fromHash(`#to=${to}&usd=1.25`)).toEqual({ to, amount: "1.25" });
    expect(fromHash(`#to=XKO${to.slice(2)}`)).toEqual({ to, amount: "" });
    expect(fromHash("#to=0x12&usd=1e9")).toEqual({ to: "", amount: "" });
    expect(fromHash("")).toEqual({ to: "", amount: "" });
  });
});
