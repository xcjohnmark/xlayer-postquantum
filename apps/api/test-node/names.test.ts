import {
  type Address,
  accountAddress,
  accountCode,
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  keyHash,
  nameIsGenuine,
  PQ_VERIFIERS,
  type PqKey,
  SignedNameSchema,
  signerFromSeed,
  signPouchName,
  toWire,
} from "@app/shared";
import * as v from "valibot";
import { type Hex, toHex } from "viem";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Database } from "../src/env";
import { emptyTables, localDatabase } from "./db";
import { type Setup, serve } from "./server";

let db: Database;
let close: () => Promise<void>;
let env: Setup;
beforeAll(async () => {
  ({ db, close } = await localDatabase());
  env = { DB: db, APP_ORIGIN: "https://app.example", RPC_URL: "https://rpc.example" } as unknown as Setup;
});
afterAll(() => close());

const recoveryHash: Hex = `0x${"0a".repeat(32)}`;
const person = (n: number) => {
  const key = signerFromSeed(new Uint8Array(32).fill(n));
  const signerHash = keyHash(key.publicKey);
  const owner = accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, signerHash, recoveryHash);
  return { key, signerHash, owner: owner.toLowerCase() as Address };
};
const [ada, bob] = [person(7), person(8)];
const onChain = new Map<string, Hex>();

let exists: boolean;
let verified: boolean;
const NOW = 1_800_000_000_000;
beforeEach(async () => {
  await emptyTables(db);
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  [exists, verified] = [true, true];
  for (const p of [ada, bob]) onChain.set(p.owner, p.signerHash);
  const answer = ({ id, method, params }: { id: number; method: string; params: { to: string }[] }) => {
    let result: unknown = exists ? accountCode(IMPLEMENTATION_ADDRESS) : "0x";
    if (method === "eth_call") {
      const to = params[0]?.to.toLowerCase() as string;
      result = to === PQ_VERIFIERS.mlDsa65 ? toHex(verified ? 1 : 0, { size: 32 }) : onChain.get(to);
    }
    return { jsonrpc: "2.0", id, result };
  };
  vi.stubGlobal("fetch", async (_: string, init: { body: string }) => {
    const b = JSON.parse(init.body);
    return Response.json(Array.isArray(b) ? b.map(answer) : answer(b));
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

let clock = 0n;
const signed = (
  p: { key: PqKey; owner: Address },
  name: string,
  at = BigInt(Date.now()) / 1_000n + (++clock % 500n),
) => {
  const claim = { owner: p.owner, name, issuedAt: at };
  return { claim, recoveryHash, publicKey: toHex(p.key.publicKey), signature: signPouchName(p.key, claim) };
};
async function send(body: unknown) {
  const r = await serve(new Request("https://api.example/v1/names", { method: "POST", body: toWire(body) }), env);
  return r.ok ? "ok" : ((await r.json()) as { error: { code: string } }).error.code;
}
async function read(name: string) {
  const r = await serve(new Request(`https://api.example/v1/names/${name}`), env);
  return r.ok ? v.parse(SignedNameSchema, await r.json()) : null;
}

it("TC6.6 a name proves who it pays, and can't be pointed at anyone else", async () => {
  expect(await send(signed(ada, "ada"))).toBe("ok");
  const got = await read("ada");
  if (!got) throw new Error("not saved");
  expect(nameIsGenuine("ada", got, ada.signerHash)).toBe(true);
  expect(await read(ada.owner)).toEqual(got);
  const turned = { ...got, claim: { ...got.claim, owner: bob.owner } };
  expect(nameIsGenuine("ada", turned, bob.signerHash)).toBe(false);
  expect(nameIsGenuine("ada", { ...got, signature: `0x${"00".repeat(3309)}` }, ada.signerHash)).toBe(false);
  // Another name's answer, a key that was replaced, and an account that isn't on X Layer.
  expect(nameIsGenuine("bob", got, ada.signerHash)).toBe(false);
  expect(nameIsGenuine("ada", got, bob.signerHash)).toBe(false);
  expect(nameIsGenuine("ada", got, null)).toBe(false);
});

it("only the account itself can take a name, and only once it exists", async () => {
  expect(await send({ ...signed(ada, "ada"), publicKey: toHex(bob.key.publicKey) })).toBe("SIGNATURE_INVALID");
  verified = false;
  expect(await send(signed(ada, "ada"))).toBe("SIGNATURE_INVALID");
  verified = true;
  exists = false;
  expect(await send(signed(ada, "ada"))).toBe("NO_ACCOUNT");
  expect(await read("ada")).toBeNull();
});

it("TC6.7 refuses kept-back names, and names that look like one already taken", async () => {
  for (const no of ["pouch", "p0uch-help", "support", "aaplx", "aapl", "okx", "admin1"]) {
    expect(await send(signed(ada, no)), no).toBe("NAME_NOT_ALLOWED");
  }
  for (const no of ["-amara", "Ada", "ab", "a--b", "0xabc", "ada!", "a".repeat(21)]) {
    expect(await send(signed(ada, no)), no).toBe("BAD_REQUEST");
  }
  expect(await send(signed(ada, "marni"))).toBe("ok");
  for (const twin of ["marni", "mar-ni", "mami", "marn1"]) {
    expect(await send(signed(bob, twin)), twin).toBe("NAME_TAKEN");
  }
  expect(await send(signed(bob, "marnie"))).toBe("ok");
});

it("keeps a given-up name for its owner for 30 days", async () => {
  await send(signed(ada, "ada"));
  vi.setSystemTime(NOW + 3_600_000);
  expect(await send(signed(ada, "ada-l"))).toBe("ok");
  expect(await read("ada")).toBeNull();
  expect(await send(signed(bob, "ada"))).toBe("NAME_TAKEN");
  vi.setSystemTime(NOW + 7_200_000);
  expect(await send(signed(ada, "ada"))).toBe("ok");
  vi.setSystemTime(NOW + 10_800_000);
  expect(await send(signed(ada, ""))).toBe("ok");
  expect(await read(ada.owner)).toBeNull();
  vi.setSystemTime(NOW + 31 * 86_400_000);
  expect(await send(signed(bob, "ada"))).toBe("ok");
});

it("TC6.5 an old signature can't bring a name back", async () => {
  const at = BigInt(NOW) / 1_000n;
  const first = signed(ada, "ada", at);
  expect(await send(first)).toBe("ok");
  expect(await send(first)).toBe("ok");
  expect(await send(signed(ada, "", at + 5n))).toBe("ok");
  expect(await send(first)).toBe("WRONG_NONCE");
  vi.setSystemTime(NOW + 3_600_000);
  expect(await send(first)).toBe("QUOTE_EXPIRED");
});

it("one account can't keep many names from others", async () => {
  const names = ["first", "second", "third", "fourth", "fifth"];
  const got: string[] = [];
  for (const [i, n] of names.entries()) {
    vi.setSystemTime(NOW + i * 3_600_000);
    got.push(await send(signed(ada, n)));
  }
  expect(got).toEqual(["ok", "ok", "ok", "ok", "LIMIT_REACHED"]);
  expect(await send(signed(ada, ""))).toBe("ok");
});

it("gives a name to one of two people who ask at once", async () => {
  const got = await Promise.all([send(signed(ada, "zoe")), send(signed(bob, "zoe"))]);
  expect(got.sort()).toEqual(["NAME_TAKEN", "ok"]);
});
