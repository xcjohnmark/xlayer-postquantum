import { describe, expect, it } from "vitest";
import { hmacSha256Hex, signWebhook, timingSafeEqual, verifyWebhook } from "../src/webhooks.js";

describe("TC7.13 webhook signatures", () => {
  const secret = "whsec_test";
  const body = '{"id":"evt_1","type":"payment.settled"}';
  const t = 1_765_400_000;

  it("HMAC-SHA256 matches RFC 4231 test case 2", async () => {
    expect(await hmacSha256Hex("Jefe", "what do ya want for nothing?")).toBe(
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
    );
  });
  it("a valid signature passes", async () => {
    const header = await signWebhook(secret, body, t);
    expect(header).toMatch(/^t=1765400000,v1=[0-9a-f]{64}$/);
    expect(await verifyWebhook(secret, header, body, t + 10)).toEqual({ ok: true });
  });
  it("a tampered body, a wrong secret or a missing header fails", async () => {
    const header = await signWebhook(secret, body, t);
    expect(await verifyWebhook(secret, header, body.replace("1", "2"), t)).toEqual({
      ok: false,
      reason: "BAD_SIGNATURE",
    });
    expect(await verifyWebhook("whsec_other", header, body, t)).toEqual({ ok: false, reason: "BAD_SIGNATURE" });
    expect(await verifyWebhook(secret, undefined, body, t)).toEqual({ ok: false, reason: "MALFORMED" });
    expect(await verifyWebhook(secret, "t=abc,v1=00", body, t)).toEqual({ ok: false, reason: "MALFORMED" });
  });
  it("t older than 300 s is rejected, and so is one too far ahead", async () => {
    const header = await signWebhook(secret, body, t);
    expect(await verifyWebhook(secret, header, body, t + 300)).toEqual({ ok: true });
    expect(await verifyWebhook(secret, header, body, t + 301)).toEqual({ ok: false, reason: "TOO_OLD" });
    expect(await verifyWebhook(secret, header, body, t - 301)).toEqual({ ok: false, reason: "TOO_OLD" });
  });
  it("constant-time compare", () => {
    expect(timingSafeEqual("abcd", "abcd")).toBe(true);
    expect(timingSafeEqual("abcd", "abce")).toBe(false);
    expect(timingSafeEqual("abcd", "abc")).toBe(false);
  });
});
