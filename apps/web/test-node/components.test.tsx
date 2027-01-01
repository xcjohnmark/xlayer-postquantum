import { STOCKS, WAD } from "@app/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { encode } from "uqr";
import { getAddress } from "viem";
import { describe, expect, it } from "vitest";
import { AfterHoursConsent } from "../src/components/AfterHoursConsent";
import { shownAmount, typedAmount } from "../src/components/AmountEntry";
import { Button } from "../src/components/Button";
import { tracks } from "../src/components/HomeView";
import { Money, Shares } from "../src/components/Money";
import { qrLayout } from "../src/components/QrCode";
import { Receipt } from "../src/components/Receipt";
import { Address, Avatar } from "../src/components/Recipient";
import { StatusSteps } from "../src/components/Status";
import { StockTile } from "../src/components/StockTile";
import { iconCheck } from "../src/icons/generated";
import { addressParts } from "../src/lib/display";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);
/** What someone sees: the part hidden from screen readers, without its tags. */
const seen = (out: string) =>
  (/aria-hidden="true">(.*?)<span class="visually-hidden">/.exec(out)?.[1] ?? "").replace(/<[^>]*>/g, "");
const ADDRESS = "0x7a3f4e1b02c9d8a6f53b1e70aa5c3b2d4e6f9c21";

describe("amounts read correctly by screen readers (8.4.3, TC8.10)", () => {
  it("dollars keep their real digits on the page and speak the whole amount", () => {
    const out = html(<Money usdcRaw={8_431_280_000n} size="xl" />);
    expect(out).toContain('class="money money-xl"');
    expect(seen(out)).toBe("$8,431.28");
    // components.css draws the rolling strip from data-n, so it must always be the digit itself.
    expect([...out.matchAll(/data-n="(\d)">(\d)</g)].map((m) => [m[1], m[2]])).toEqual(
      [..."843128"].map((d) => [d, d]),
    );
    expect(out).toContain(
      '<span class="visually-hidden">eight thousand four hundred thirty-one dollars and twenty-eight cents</span>',
    );
    expect(html(<Money usdcRaw={-24_000_000n} />)).toContain("minus twenty-four dollars");
  });

  it("only a balance too long for a phone is set smaller", () => {
    expect(html(<Money usdcRaw={99_999_990_000n} size="xl" />)).not.toContain("data-long");
    expect(html(<Money usdcRaw={1_234_567_890_000n} size="xl" />)).toContain("data-long");
  });

  it("shares show the ticker without its suffix and speak digit by digit", () => {
    const out = html(<Shares raw={106_600_000_000_000_000n} multiplierWad={WAD} ticker="AAPLx" decimals={4} />);
    expect(out).toContain('<span aria-hidden="true">0.1066 AAPL</span>');
    expect(out).toContain("zero point one zero six six shares of AAPL");
  });
});

describe("stocks (brand.md §7.3)", () => {
  const AAPLX = STOCKS.find((s) => s.ticker === "AAPLx") as (typeof STOCKS)[number];
  const FAKE = "0x00000000000000000000000000000000000000aa";

  it("says which company a token tracks, found by address in any case (R9)", () => {
    expect(tracks(AAPLX.token.toUpperCase().replace("0X", "0x"))).toBe("Tracks Apple");
    expect(tracks(FAKE)).toBeNull();
  });

  it("shows the issuer's logo for both forms of a stock, from Pouch itself, and none for an unknown token", () => {
    for (const t of [AAPLX.token, AAPLX.xStock]) {
      expect(html(<StockTile token={t} />)).toContain('src="/logos/AAPL.svg" alt=""');
    }
    expect(html(<StockTile token={FAKE} />)).not.toContain("<img");
  });
});

describe("addresses and avatars", () => {
  it("shows a checksummed address with its first and last four marked (R10)", () => {
    const full = getAddress(ADDRESS);
    expect(addressParts(ADDRESS)).toEqual({
      start: full.slice(0, 6),
      middle: full.slice(6, -4),
      end: full.slice(-4),
      full,
    });
    const out = html(<Address address={ADDRESS} short />);
    expect(out).toContain(`<b>${full.slice(0, 6)}</b>…<b>${full.slice(-4)}</b>`);
    expect(out).toContain(`<span class="visually-hidden">${full}</span>`);
    expect(addressParts("0x1234")).toBeNull();
  });

  it("gives a person the first letters of their name, or a figure when there is none", () => {
    expect(html(<Avatar name="Ada Obi Eze" size="lg" />)).toBe(
      '<span class="disc disc-lg" aria-hidden="true">AO</span>',
    );
    expect(html(<Avatar name="@kofi" />)).toContain(">K<");
    expect(html(<Avatar />)).toContain("<svg");
  });
});

describe("consent, buttons and receipts", () => {
  it("asks for after-hours consent with a real, labelled checkbox, unticked until ticked", () => {
    const off = html(
      <AfterHoursConsent checked={false} onChange={() => undefined} usesUpTo="Uses up to 0.1066 AAPL." />,
    );
    expect(off).toMatch(/<label class="consent"><input type="checkbox"\/><span><b>I accept after-hours pricing<\/b>/);
    const on = html(<AfterHoursConsent checked onChange={() => undefined} usesUpTo="x" />);
    expect(on).toContain('<input type="checkbox" checked=""/>');
  });

  it("lists the steps in order and announces the one in progress", () => {
    const out = html(
      <StatusSteps
        steps={[
          { label: "Signed with your quantum-safe key", state: "done" },
          { label: "Confirming on X Layer", state: "now" },
          { label: "Paid Café Mila", state: "todo" },
        ]}
      />,
    );
    expect(out).toContain('<ol class="steps"><li class="step" data-state="done">');
    expect(out).toContain(
      '<li class="step"><span class="dot"></span>Paid Café Mila<span class="visually-hidden">, not started</span>',
    );
    expect(out).toContain('<p class="visually-hidden" aria-live="polite">Confirming on X Layer</p>');
  });

  it("marks a busy button and an icon-only button", () => {
    expect(html(<Button busy>Pay</Button>)).toContain('aria-busy="true"');
    expect(html(<Button icon={iconCheck} aria-label="Done" />)).toMatch(
      /class="[^"]*btn-icon[^"]*"[^>]*aria-label="Done"/,
    );
  });

  it("links a receipt to OKLink in a new tab without an opener", () => {
    const tx = `0x${"ab".repeat(32)}` as const;
    const out = html(
      <Receipt who="@kofi" headline="Sent to @kofi" amount="$45.48" status="Sent" rows={[]} txHash={tx} />,
    );
    expect(out).toContain(`href="https://www.oklink.com/xlayer/tx/${tx}" target="_blank" rel="noopener noreferrer"`);
  });
});

describe("amount entry and QR code", () => {
  it("shows typed amounts grouped, with the dollar sign only for dollars", () => {
    expect(shownAmount({ unit: "usd", text: "1234.5" })).toBe("$1,234.5");
    expect(shownAmount({ unit: "usd", text: "" })).toBe("$0");
    expect(shownAmount({ unit: "shares", text: "0.2" })).toBe("0.2");
    expect(shownAmount({ unit: "shares", text: "12345." })).toBe("12,345.");
  });

  it("a typed amount passes the keypad's own rules, whatever is pasted", () => {
    const typed = (unit: "usd" | "shares", text: string) => typedAmount({ unit, text: "9" }, text).text;
    expect(typed("usd", "$1,234.50")).toBe("1234.50");
    expect(typed("usd", "12.345")).toBe("12.34");
    expect(typed("usd", "-5e3")).toBe("53");
    expect(typed("usd", "1.2.3")).toBe("1.23");
    expect(typed("usd", "")).toBe("");
  });

  it("draws exactly the code's dark modules, clearing only data modules for the symbol", () => {
    for (const value of ["https://usepouch.xyz/pay/sample", `ethereum:${ADDRESS}@196`]) {
      const qr = encode(value, { ecc: "H", border: 0 });
      const { size, hole, from, modules } = qrLayout(value);
      expect(size).toBe(qr.size);
      expect(hole % 2).toBe(1);
      expect(hole * hole).toBeLessThan(qr.size * qr.size * 0.09);
      for (const [x, y] of modules) expect(qr.data[y]?.[x]).toBe(true);
      const drawn = new Set(modules.map(([x, y]) => `${x},${y}`));
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const finder = (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
          const cleared = x >= from && x < from + hole && y >= from && y < from + hole && qr.types[y]?.[x] === 0;
          if (qr.data[y]?.[x] && !finder && !cleared) expect(drawn.has(`${x},${y}`)).toBe(true);
        }
      }
    }
  });
});
