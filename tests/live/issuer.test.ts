/** When the live tests may go without the issuer's price. The answers here are made up; nothing is asked. */
import { afterEach, expect, it, vi } from "vitest";
import { issuerShareE8 } from "./issuer";

const HOLIDAY = Date.parse("2027-01-01T15:00:00Z");
const SATURDAY = Date.parse("2027-01-02T15:00:00Z");
const MONDAY = Date.parse("2027-01-04T15:00:00Z");
const says = (body: string, status = 200) => vi.stubGlobal("fetch", async () => new Response(body, { status }));
afterEach(() => vi.unstubAllGlobals());

it("goes without a price only when the issuer gives none and US markets are closed", async () => {
  for (const none of ['{"quote":0}', '{"quote":null}']) {
    says(none);
    expect(await issuerShareE8("SPYx", HOLIDAY)).toBeNull();
    expect(await issuerShareE8("SPYx", SATURDAY)).toBeNull();
    await expect(issuerShareE8("SPYx", MONDAY)).rejects.toThrow("while US markets are open");
  }
});

it("compares whenever there is a price, and fails on an error or another shape at any time", async () => {
  says('{"quote":729.5}');
  for (const at of [HOLIDAY, MONDAY]) expect(await issuerShareE8("SPYx", at)).toBe(72_950_000_000n);
  says("{}");
  await expect(issuerShareE8("SPYx", HOLIDAY)).rejects.toThrow("no quote");
  says('{"quote":0}', 503);
  await expect(issuerShareE8("SPYx", HOLIDAY)).rejects.toThrow("503");
});
