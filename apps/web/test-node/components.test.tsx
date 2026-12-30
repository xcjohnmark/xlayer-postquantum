import { WAD } from "@app/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { encode } from "uqr";
import { getAddress } from "viem";
import { describe, expect, it } from "vitest";
import { AfterHoursConsent } from "../src/components/AfterHoursConsent";
import { shownAmount } from "../src/components/AmountEntry";
import { Button } from "../src/components/Button";
import { holdingLine } from "../src/components/HomeView";
import { Money, Shares } from "../src/components/Money";
import { qrLayout } from "../src/components/QrCode";
import { QuoteTimer, secondsLeft } from "../src/components/QuoteTimer";
import { Receipt } from "../src/components/Receipt";
import { Address } from "../src/components/Recipient";
import { markChanged, type PreviewLine, SpendPreview } from "../src/components/SpendPreview";
import { StatusSteps } from "../src/components/Status";
import { iconCheck } from "../src/icons/generated";
import { addressParts, avatarHue } from "../src/lib/display";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);
const ADDRESS = "0x7a3f4e1b02c9d8a6f53b1e70aa5c3b2d4e6f9c21";

describe("amounts read correctly by screen readers (8.4.3, TC8.10)", () => {
  it("dollars show split cents and speak the whole amount", () => {
    const out = html(<Money usdcRaw={8_431_280_000n} size="xl" />);
    expect(out).toContain('class="money money-xl"');
    expect(out).toContain('<span aria-hidden="true">$8,431<span class="cents">.28</span></span>');
    expect(out).toContain(
      '<span class="visually-hidden">eight thousand four hundred thirty-one dollars and twenty-eight cents</span>',
    );
    expect(html(<Money usdcRaw={-24_000_000n} />)).toContain("minus twenty-four dollars");
  });

  it("shares show the ticker without its suffix and speak digit by digit", () => {
    const out = html(<Shares raw={106_600_000_000_000_000n} multiplierWad={WAD} ticker="AAPLx" decimals={4} />);
    expect(out).toContain('<span aria-hidden="true">0.1066 AAPL</span>');
    expect(out).toContain("zero point one zero six six shares of AAPL");
  });
});

describe("holdings rows (brand.md §9)", () => {
  const line = (token: string) => renderToStaticMarkup(<small>{holdingLine(token, "21.40")}</small>);
  it("say which company a token tracks, found by address in any case (R9)", () => {
    expect(line("0x943BF64D566C32A2BCD41AC92FB63C111CC9DE8F")).toBe(
      '<small>Tracks Apple · 21.40<span class="visually-hidden"> shares</span></small>',
    );
  });
  it("show the shares alone for a token that is not on the allowlist", () => {
    expect(line("0xb200000000000000000000c85a31389d71f3ecfb")).toBe(
      '<small>21.40<span class="visually-hidden"> shares</span></small>',
    );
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

  it("gives a name or address a stable hue from the eight", () => {
    const hues = ["@kofi", "@ada", "@lucas", ADDRESS, ADDRESS.toUpperCase().replace("0X", "0x")].map(avatarHue);
    for (const h of hues) expect(h).toBeGreaterThanOrEqual(1);
    for (const h of hues) expect(h).toBeLessThanOrEqual(8);
    expect(hues[3]).toBe(hues[4]);
  });
});

describe("spend preview and quote timer", () => {
  const lines = (sell: string): PreviewLine[] => [
    { id: "sell", label: "Sell", value: `${sell} AAPL`, compare: sell },
    { id: "fees", label: "Fees", value: "$0.12", compare: "12" },
  ];

  it("flags only the lines that moved since the last quote", () => {
    const next = markChanged(lines("0.1062"), [...lines("0.1066"), { id: "note", label: "Note", value: "Hi" }]);
    expect(next.map((l) => [l.id, l.changed])).toEqual([
      ["sell", true],
      ["fees", false],
      ["note", false],
    ]);
    expect(html(<SpendPreview lines={next} />)).toContain(
      '<div class="line changed"><span>Sell</span><b>0.1066 AAPL</b>',
    );
    expect(markChanged(undefined, lines("1")).some((l) => l.changed)).toBe(false);
  });

  it("counts whole seconds down to zero and says them in words", () => {
    expect(secondsLeft(30_000, 0)).toBe(30);
    expect(secondsLeft(30_000, 17_001)).toBe(13);
    expect(secondsLeft(30_000, 31_000)).toBe(0);
    const out = html(<QuoteTimer expiresAtMs={30_000} nowMs={18_000} />);
    expect(out).toContain('role="timer" aria-label="Price held for 12 seconds"');
    expect(out).toContain(">0:12<");
    expect(html(<QuoteTimer expiresAtMs={1_000} nowMs={0} />)).toContain("Price held for 1 second");
  });

  it("asks for after-hours consent with a real, labelled checkbox, unticked until ticked", () => {
    const off = html(
      <AfterHoursConsent checked={false} onChange={() => undefined} usesUpTo="Uses up to 0.1066 AAPL." />,
    );
    expect(off).toMatch(/<label class="consent"><input type="checkbox"\/><span><b>I accept after-hours pricing<\/b>/);
    const on = html(<AfterHoursConsent checked onChange={() => undefined} usesUpTo="x" />);
    expect(on).toContain('<input type="checkbox" checked=""/>');
  });
});

describe("status, buttons and receipts", () => {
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
    expect(html(<Button icon={iconCheck} aria-label="Done" />)).toContain('class="btn    btn-icon"');
  });

  it("links a receipt to Basescan in a new tab without an opener", () => {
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
