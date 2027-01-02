import { keyHash, nameFrom, nameProblem, nameShape, signerFromSeed, signPouchName, toWire } from "@app/shared";
import { toHex } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readKeys } from "../src/lib/chain";
import { findByName } from "../src/lib/names";

vi.mock("../src/lib/chain", async (original) => ({
  ...(await original<typeof import("../src/lib/chain")>()),
  readKeys: vi.fn(),
}));
afterEach(() => vi.unstubAllGlobals());

const key = signerFromSeed(new Uint8Array(32).fill(7));
const owner = `0x${"ab".repeat(20)}` as const;
const claim = { owner, name: "ada", issuedAt: 1n };
const signed = {
  claim,
  recoveryHash: `0x${"0a".repeat(32)}`,
  publicKey: toHex(key.publicKey),
  signature: signPouchName(key, claim),
};
const serve = (body: unknown, status = 200) =>
  vi.stubGlobal("fetch", async () => new Response(toWire(body as object), { status }));
const holds = (signerHash: string) => vi.mocked(readKeys).mockResolvedValue({ signerHash } as never);

describe("TC6.6 paying a Pouch name", () => {
  it("gives the address only when the account's own key signed the name", async () => {
    serve(signed);
    holds(keyHash(key.publicKey));
    expect(await findByName("ada")).toBe(owner);
  });

  it("refuses a changed address, another name's answer, and a replaced key", async () => {
    holds(keyHash(key.publicKey));
    serve({ ...signed, claim: { ...claim, owner: `0x${"cd".repeat(20)}` } });
    await expect(findByName("ada")).rejects.toThrow("won't pay it");
    serve(signed);
    await expect(findByName("bob")).rejects.toThrow("won't pay it");
    holds(`0x${"99".repeat(32)}`);
    await expect(findByName("ada")).rejects.toThrow("won't pay it");
    vi.mocked(readKeys).mockResolvedValue(null);
    await expect(findByName("ada")).rejects.toThrow("won't pay it");
  });

  it("says when nobody has it, and when X Layer can't be asked", async () => {
    serve({ error: { code: "NOT_FOUND", message: "" } }, 404);
    expect(await findByName("ada")).toBeNull();
    serve(signed);
    vi.mocked(readKeys).mockRejectedValue(new Error("down"));
    await expect(findByName("ada")).rejects.toThrow("couldn't be checked");
  });
});

it("TC6.7 reads what people type, and keeps some names back", () => {
  expect(nameFrom(" @Ada-L ")).toBe("ada-l");
  for (const no of ["ab", "-ada", "ada-", "a--b", "0xada", "xkoada", "XKO7058", "ada l", "a".repeat(21), "адa"])
    expect(nameFrom(no)).toBeNull();
  for (const no of ["pouch", "my-pouch", "supp0rt", "tsla", "TSLAx", "okx"]) expect(nameProblem(no), no).toBeDefined();
  for (const no of ["0xada", "xko", "@XKOada", "xk0ada", "xk-o7058"])
    expect(nameProblem(no), no).toContain("because addresses do");
  for (const yes of ["ada", "chidi", "kofi99", "amara-o"]) expect(nameProblem(yes), yes).toBeUndefined();
  expect(nameShape("marni")).toBe(nameShape("mam1"));
});
