/** X Layer's own verifier on a payment request, as the relayer asks it. Sends nothing. Run: `npm run test:live`. */
import { createPublicClient, http, toHex } from "viem";
import { expect, it } from "vitest";
import {
  AMOUNT,
  ANY_DOLLAR,
  noteHash,
  requestId,
  signerFromSeed,
  signRequest,
  verifierCall,
  verifierSaysYes,
} from "../../packages/shared/src/index";

const client = createPublicClient({
  transport: http(process.env.XLAYER_RPC_URL ?? "https://rpc.xlayer.tech", { retryCount: 6, retryDelay: 1_000 }),
});

it("accepts a signed request, and refuses it once the amount is changed", async () => {
  const key = signerFromSeed(new Uint8Array(32).fill(7));
  const request = {
    salt: noteHash("salt"),
    recipient: "0x0000000000000000000000000000000000540b01",
    amountType: AMOUNT.fixedUsd,
    usdMicros: 5_000_000n,
    rawAmount: 0n,
    receiveTokens: ANY_DOLLAR,
    reference: noteHash("Tea"),
    expiry: 2_000_000_000n,
    reusable: false,
    acceptStockWhenClosed: false,
  } as const;
  const signature = signRequest(key, request);
  const ask = async (usdMicros: bigint) =>
    verifierSaysYes(
      (await client.call(verifierCall(toHex(key.publicKey), requestId({ ...request, usdMicros }), signature))).data,
    );
  expect(await ask(5_000_000n)).toBe(true);
  expect(await ask(5_000_001n)).toBe(false);
});
