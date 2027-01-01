// @vitest-environment jsdom
import { pouchFee, rawNeededForUsdc } from "@app/shared";
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Simulator, sheetRows } from "../src/components/site/Simulator";
import { AAPL, CAFE, HELD, KOFI, MSFT, TSLA } from "../src/components/site/samples";
import {
  type Action,
  canReview,
  fresh,
  holdings,
  QUOTE_MS,
  type Quoted,
  quoteFor,
  SEND_AMOUNTS,
  type Sim,
  type SimMarket,
  SWAP_AMOUNTS,
  step,
} from "../src/components/site/simulation";
import { planSwap } from "../src/lib/convert";
import { quoteSale } from "../src/lib/sale";

const run = (s: Sim, ...actions: Action[]) => actions.reduce(step, s);
const quoted = (s: Sim) => {
  const q = quoteFor(s);
  if (typeof q === "string") throw new Error(q);
  return q as Quoted;
};
const now = 1_000;
const SIGNED: Action[] = [{ do: "review" }, { do: "sign" }, { do: "submit" }];

describe("the simulator's rules (plan W2.2)", () => {
  it("quotes what the app quotes: the fee, the shares, and the most a signature allows", () => {
    const pay = quoted(run(fresh("open"), { do: "start", task: "pay", now }));
    expect(pay.fee).toBe(CAFE.feeUsdcRaw);
    expect(pay.gives).toBe(CAFE.soldRaw);
    expect(pay.keeps).toBe(CAFE.keepRaw);

    const weekend = run(fresh("closed"), { do: "start", task: "send", now });
    const poolE8 = (TSLA.priceE8 * 9_958n) / 10_000n;
    const total = KOFI.usdcRaw + pouchFee(KOFI.usdcRaw);
    const own = quoteSale({ total, held: TSLA.raw, shareE8: TSLA.priceE8, multiplierWad: 10n ** 18n, poolE8 });
    const q = quoted(weekend);
    expect(q.gives).toBe(rawNeededForUsdc(total, poolE8));
    expect(q.gives).toBeGreaterThan(KOFI.soldRaw);
    expect(q.order).toMatchObject({ kind: "sale", about: own.about, sale: { maxSold: own.maxSold } });
  });

  it("swaps with the app's own plan", () => {
    const q = quoted(run(fresh("open"), { do: "start", task: "swap", now }));
    const one = 10n ** 18n;
    const quotes = new Map(HELD.map((s) => [s.token, { shareE8: s.priceE8, multiplierWad: one, poolE8: s.priceE8 }]));
    const plan = planSwap({ from: { token: TSLA.token, stock: TSLA.token }, raw: one / 2n, to: MSFT.token, quotes });
    expect(q.order).toMatchObject({
      kind: "conversion",
      conversion: { steps: plan.steps, amount: plan.least, fee: plan.fee, feeToken: plan.feeToken },
      swap: { about: plan.about },
    });
  });

  it("prices every choice it offers, in every market", () => {
    for (const market of ["open", "after", "closed"] as SimMarket[]) {
      for (const { token } of HELD) {
        for (const amount of SEND_AMOUNTS) quoted({ ...fresh(market), task: "send", from: token, amount });
        for (const { token: to } of HELD.filter((s) => s.token !== token)) {
          for (const amount of SWAP_AMOUNTS) quoted({ ...fresh(market), task: "swap", from: token, to, amount });
        }
      }
    }
  });

  it("asks for consent outside market hours, and again after the market changes", () => {
    const s = run(fresh("after"), { do: "start", task: "pay", now });
    expect(s.consent).toBe(false);
    expect(canReview(s)).toBe(false);
    expect(run(s, { do: "review" }).sheet).toBe("closed");
    const yes = run(s, { do: "consent", given: true });
    expect(run(yes, { do: "review" }).sheet).toBe("open");
    const moved = run(yes, { do: "review" }, { do: "market", market: "closed", now });
    expect(moved).toMatchObject({ consent: false, sheet: "closed" });
    expect(run(yes, { do: "home" }, { do: "start", task: "pay", now }).consent).toBe(false);
  });

  it("won't sign an expired price, and prices again when asked", () => {
    const s = run(fresh("open"), { do: "start", task: "pay", now }, { do: "review" });
    const late = run(s, { do: "expire" });
    expect(late).toMatchObject({ expired: true, sheet: "closed" });
    expect(run(late, ...SIGNED).screen).toBe("order");
    const again = run(late, { do: "requote", now: 90_000 });
    expect(again).toMatchObject({ expired: false, expiresAtMs: 90_000 + QUOTE_MS });
    expect(run(again, ...SIGNED).screen).toBe("confirming");
  });

  it("moves nothing, and confirms nothing, before the last step", () => {
    const start = run(fresh("open"), { do: "start", task: "pay", now });
    expect(run(start, { do: "sign" })).toEqual(start);
    expect(run(start, { do: "submit" })).toEqual(start);
    expect(run(start, { do: "confirm" })).toEqual(start);
    const waiting = run(start, ...SIGNED);
    expect(waiting.held).toEqual(start.held);
    expect(waiting.done).toEqual([]);
    const paid = run(waiting, { do: "confirm" });
    expect(paid).toMatchObject({ screen: "receipt", done: ["pay"] });
    expect(paid.held.get(AAPL.token)).toBe(CAFE.keepRaw);
    expect(run(paid, { do: "confirm" })).toEqual(paid);
  });

  it("settles what was signed, even if the market moves while it confirms", () => {
    const waiting = run(fresh("open"), { do: "start", task: "send", now }, ...SIGNED);
    const paid = run(waiting, { do: "market", market: "closed", now }, { do: "confirm" });
    expect(paid.held.get(TSLA.token)).toBe(KOFI.keepRaw);
  });

  it("refuses more than is held, and never goes below zero", () => {
    let s = fresh("open");
    for (let i = 0; i < 40; i++) {
      s = run(s, { do: "start", task: "swap", now }, { do: "amount", amount: 10n ** 18n, now }, ...SIGNED, {
        do: "confirm",
      });
      for (const raw of s.held.values()) expect(raw).toBeGreaterThanOrEqual(0n);
    }
    expect(quoteFor(run(s, { do: "start", task: "swap", now }))).toMatch(/^You have /);
    expect(holdings(s.held).spendableUsdcRaw).toBeLessThan(6_500_000_000n);
    expect(run(s, { do: "reset" })).toEqual(fresh("open"));
  });

  it("builds the confirm sheet from the order that would be signed (R18)", () => {
    const s = run(fresh("open"), { do: "start", task: "pay", now });
    const rows = sheetRows(s, quoted(s));
    expect(rows.find((r) => r.label === "To")?.value).toBe(CAFE.who);
    expect(rows.find((r) => r.label === "They get")?.value).toBe("$24.00 USDC");
    expect(rows.map((r) => r.label)).toContain("Never more than");
  });
});

describe("the simulator on the page (plan W2.3)", () => {
  let root: Root;
  let box: HTMLElement;
  const calls = vi.fn();
  const text = () => box.textContent ?? "";
  const button = (name: string) => {
    const all = [...box.querySelectorAll("button")];
    const b = all.find((e) => (e.getAttribute("aria-label") ?? e.textContent ?? "").includes(name));
    if (!b) throw new Error(`No button "${name}" in: ${all.map((e) => e.textContent).join(" | ")}`);
    return b;
  };
  const click = (name: string) => act(async () => button(name).click());
  const pass = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));
  const serious = async () => {
    vi.useRealTimers();
    const { violations } = await axe.run(box, { rules: { "color-contrast": { enabled: false } } });
    vi.useFakeTimers();
    return violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
  };

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers();
    calls.mockClear();
    for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "indexedDB"]) {
      vi.stubGlobal(
        name,
        new Proxy(function refused() {}, {
          apply: () => calls(name),
          construct: () => ({ used: calls(name) }),
          get: () => calls(name),
        }),
      );
    }
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(calls);
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    box = document.body.appendChild(document.createElement("main"));
    root = createRoot(box);
    await act(async () => root.render(<Simulator market="open" />));
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    box.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("pays, sends and swaps with no network and nothing stored", async () => {
    expect(text()).toContain("$6,500.00");
    for (const [task, act1, sheet, done] of [
      ["Pay Café Mila", "Pay $24.00", "Confirm payment", "Paid Café Mila"],
      ["Send $25", "Send $25.00", "Confirm payment", "Paid @kofi"],
      ["Swap TSLA", "Swap", "Confirm swap", "You got"],
    ] as const) {
      await click(task);
      const main = [...box.querySelectorAll<HTMLButtonElement>(".cta button")].find((b) => b.textContent === act1);
      await act(async () => main?.click());
      expect(box.querySelector('[role="dialog"]')?.textContent).toContain(sheet);
      await click("Confirm with passkey");
      expect(text()).not.toContain("Confirmed");
      await pass(700);
      expect(text()).toContain("Confirming on X Layer");
      expect(text()).not.toContain("Confirmed");
      await pass(1_700);
      expect(text()).not.toContain("Confirmed");
      await pass(100);
      expect(text()).toContain(done);
      expect(text()).toContain("Confirmed");
      await click("Done");
    }
    expect(box.querySelectorAll(".task .n[data-done]")).toHaveLength(3);
    expect(calls).not.toHaveBeenCalled();
  });

  it("starts with the after-hours box unticked, and Pay waits for it", async () => {
    await click("Overnight");
    await click("Pay Café Mila");
    const tick = box.querySelector<HTMLInputElement>(".consent input");
    expect(tick?.checked).toBe(false);
    expect(text()).toContain("0.42% below");
    expect(button("Pay $24.00").disabled).toBe(true);
    await act(async () => tick?.click());
    expect(button("Pay $24.00").disabled).toBe(false);
    await click("After hours");
    expect(box.querySelector<HTMLInputElement>(".consent input")?.checked).toBe(false);
  });

  it("offers a new price when the old one runs out", async () => {
    await click("Pay Café Mila");
    await pass(QUOTE_MS + 300);
    expect(text()).toContain("Expired");
    await click("Get a new quote");
    expect(button("Pay $24.00").disabled).toBe(false);
  });

  it("the sheet closes on Escape, and the screen behind it can't be used while it is open", async () => {
    await click("Pay Café Mila");
    await click("Pay $24.00");
    expect(box.querySelector(".app")?.hasAttribute("inert")).toBe(true);
    const dialog = box.querySelector('[role="dialog"]');
    expect(document.activeElement).toBe(dialog);
    await act(async () => dialog?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(box.querySelector(".app")?.hasAttribute("inert")).toBe(false);
  });

  it("says so when a button belongs to the app only", async () => {
    await click("Scan");
    expect(box.querySelector('[role="status"].on')?.textContent).toContain("That part is in the app");
  });

  it("axe finds no serious or critical issue on Home, an order, its sheet and the receipt", async () => {
    expect(await serious()).toEqual([]);
    await click("After hours");
    await click("Swap TSLA");
    expect(await serious()).toEqual([]);
    await act(async () => box.querySelector<HTMLInputElement>(".consent input")?.click());
    await act(async () => box.querySelector<HTMLButtonElement>(".cta button")?.click());
    expect(await serious()).toEqual([]);
    await click("Confirm with passkey");
    await pass(700);
    await pass(1_800);
    expect(text()).toContain("Receipt");
    expect(await serious()).toEqual([]);
  });
});
