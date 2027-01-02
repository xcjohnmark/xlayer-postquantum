// @vitest-environment jsdom
// The developer guide (technical.md §13.5). Every sample on every page is run or checked here, so none can go stale.

import { createHmac } from "node:crypto";
import {
  type Business,
  businessId,
  CASH,
  type Checkout,
  CreateCheckoutSchema,
  checkoutId,
  MAX_CHECKOUT_SECONDS,
  MAX_ORDER_TEXT,
  MAX_ORDER_USDC,
  MIN_CHECKOUT_SECONDS,
  signWebhook,
  toWire,
  WEBHOOK_TOLERANCE_SEC,
} from "@app/shared";
import axe from "axe-core";
import { renderToStaticMarkup } from "react-dom/server";
import * as v from "valibot";
import * as viem from "viem";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { Pouch, SIGNATURE_HEADER, verifyWebhook } from "../../../packages/sdk/src/index";
import { PayWithStocks } from "../../../packages/sdk/src/react";
import { KEYLESS } from "../scripts/shell.mjs";
import { generateStaticParams, GET as textFile } from "../src/app/developers/[text]/route";
import { GET as overviewFile } from "../src/app/developers.md/route";
import { GET as llmsFile } from "../src/app/llms.txt/route";
import { Guide } from "../src/components/guide/Guide";
import { GUIDE, type GuideFile, NOT_YET, sourceOf, textOf, waiting } from "../src/components/guide/pages";
import { idOf, parse, spans } from "../src/lib/markdown";
import { SCREENS } from "../src/routes";

vi.mock("../src/styles/guide.css", () => ({}));
vi.mock("next/link", () => ({
  default: ({ prefetch: _, ...p }: { prefetch?: boolean } & React.ComponentProps<"a">) => <a {...p} />,
}));

const files = GUIDE.map((p) => p.file);
const everything = files.map(sourceOf).join("\n");
const samples = files.flatMap((file) =>
  parse(sourceOf(file)).blocks.flatMap((b) => (b.kind === "code" ? [{ ...b, file, at: `${file}: ${b.title}` }] : [])),
);
const checked = new Set<string>();
const sample = (file: GuideFile, title: string) => {
  const s = samples.find((x) => x.file === file && x.title === title);
  if (!s) throw new Error(`The guide has no "${title}" in ${file}`);
  checked.add(s.at);
  return s.text;
};

/** Runs a sample as a developer would, with its imports handed in. */
const run = (code: string, given: Record<string, unknown>, result = "undefined") => {
  const body = code.replace(/^import .*$/gm, "").replace(/^export /gm, "");
  const AsyncFunction = (async () => {}).constructor as new (...a: string[]) => (...a: unknown[]) => Promise<unknown>;
  return new AsyncFunction(...Object.keys(given), `${body}\nreturn ${result};`)(...Object.values(given));
};

const account = `0x${"ab".repeat(20)}` as const;
const business: Business = { account, name: "Kicks", website: "example.com", issuedAt: 1n };
const checkout: Checkout = {
  business: businessId(business),
  usdMicros: 140_000_000n,
  order: "8812",
  returnUrl: "",
  expiry: 1_900_000_000n,
  salt: `0x${"05".repeat(32)}`,
};
const id = checkoutId(checkout);
const env = {
  POUCH_API_KEY: `pouch_live_${"1".repeat(64)}`,
  POUCH_ACCOUNT: account,
  POUCH_WEBHOOK_SECRET: "whsec_x",
};
const message = JSON.stringify({ id: "evt_1", type: "payment.settled", data: { order: "8812", checkoutId: id } });
const now = () => Math.floor(Date.now() / 1_000);
afterEach(() => vi.unstubAllGlobals());

describe("every sample runs as written", () => {
  it("makes and reads a checkout", async () => {
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      if (!init.body) return new Response(toWire({ checkout, payment: null }));
      const b = JSON.parse(String(init.body));
      const terms = { ...b, usdMicros: BigInt(b.usdMicros), expiry: BigInt(b.expiry), business: checkout.business };
      return new Response(toWire({ id: checkoutId(terms), business }));
    });
    const create = sample("quickstart", "Make a checkout");
    const given = { Pouch, process: { env } };
    expect(await run(create, given, "checkout.url")).toMatch(/^https:\/\/usepouch\.xyz\/checkout\/0x[0-9a-f]{64}$/);
    expect(await run(`${create}\n${sample("webhooks", "Read a checkout")}`, given, "status")).toBe("open");
    const settings = sample("quickstart", "Your server's settings");
    for (const name of ["POUCH_API_KEY", "POUCH_ACCOUNT"]) {
      expect(settings).toContain(name);
      expect(create).toContain(name);
    }
  });

  it("marks an order paid only from a message Pouch signed", async () => {
    const markOrderPaid = vi.fn();
    const given = { verifyWebhook, SIGNATURE_HEADER, markOrderPaid, process: { env } };
    const POST = (await run(sample("quickstart", "Receive the message"), given, "POST")) as (
      r: Request,
    ) => Promise<Response>;
    const send = async (secret: string) =>
      new Request("https://example.com/pouch", {
        method: "POST",
        headers: { [SIGNATURE_HEADER]: await signWebhook(secret, message, now()) },
        body: message,
      });
    expect((await POST(await send("whsec_other"))).status).toBe(400);
    expect(markOrderPaid).not.toHaveBeenCalled();
    expect((await POST(await send("whsec_x"))).status).toBe(200);
    expect(markOrderPaid).toHaveBeenCalledExactlyOnceWith("8812", id);
  });

  it("does the same in Express, from the raw text", async () => {
    const markOrderPaid = vi.fn();
    let handle: ((req: unknown, res: unknown) => Promise<void>) | undefined;
    const raw = vi.fn();
    const express = Object.assign(
      () => ({
        post: (_path: string, _raw: unknown, h: typeof handle) => {
          handle = h;
        },
      }),
      { raw },
    );
    await run(sample("webhooks", "Express"), {
      express,
      verifyWebhook,
      SIGNATURE_HEADER,
      markOrderPaid,
      process: { env },
    });
    expect(raw).toHaveBeenCalledWith({ type: "application/json" });
    const ask = async (secret: string) => {
      const said = { status: 200, body: "" };
      const res = {
        status: (n: number) => {
          said.status = n;
          return res;
        },
        send: (b: string) => {
          said.body = b;
        },
      };
      const signature = await signWebhook(secret, message, now());
      await handle?.(
        { get: (h: string) => (h === SIGNATURE_HEADER ? signature : ""), body: Buffer.from(message) },
        res,
      );
      return said;
    };
    expect(await ask("whsec_other")).toEqual({ status: 400, body: "Not from Pouch" });
    expect(markOrderPaid).not.toHaveBeenCalled();
    expect(await ask("whsec_x")).toEqual({ status: 200, body: "ok" });
    expect(markOrderPaid).toHaveBeenCalledExactlyOnceWith("8812", id);
  });

  it("sends yourself a message that the SDK accepts", async () => {
    const answers: unknown[] = [];
    vi.stubGlobal("fetch", async (_: string, init: { headers: Record<string, string>; body: string }) => {
      const event = await verifyWebhook("whsec_x", init.headers[SIGNATURE_HEADER], init.body);
      expect(event.type).toBe("payment.settled");
      return new Response("ok");
    });
    const code = sample("webhooks", "Send yourself a message");
    await run(code, { createHmac, process: { env }, console: { log: (x: unknown) => answers.push(x) } });
    expect(answers).toEqual([200]);
  });

  it("counts the dollars a transaction brought, and nothing else", async () => {
    const transfer = (token: string, to: string, value: bigint) => ({
      address: token,
      topics: viem.encodeEventTopics({
        abi: viem.erc20Abi,
        eventName: "Transfer",
        args: { from: `0x${"01".repeat(20)}`, to: to as viem.Address },
      }),
      data: viem.toHex(value, { size: 32 }),
      blockNumber: "0x1",
      logIndex: "0x0",
      transactionIndex: "0x0",
      transactionHash: id,
      blockHash: id,
      removed: false,
    });
    let status = "0x1";
    const logs = [
      transfer(CASH.usdc, account, 140_000_000n),
      transfer(CASH.usdc, `0x${"02".repeat(20)}`, 700_000n),
      transfer(`0x${"03".repeat(20)}`, account, 999n),
    ];
    vi.stubGlobal("fetch", async (_: unknown, init: { body: string }) =>
      Response.json({ jsonrpc: "2.0", id: JSON.parse(init.body).id, result: { status, logs, blockNumber: "0x1" } }),
    );
    const code = sample("security", "Check a payment");
    const received = (await run(code, { ...viem }, "dollarsReceived")) as (t: string, a: string) => Promise<bigint>;
    expect(await received(id, account)).toBe(140_000_000n);
    status = "0x0";
    expect(await received(id, account)).toBe(0n);
    for (const token of Object.values(CASH)) expect(code).toContain(token);
  });

  it("sends the API what it accepts, and names files that exist", () => {
    const sent = /-d '(.*)'$/s.exec(sample("api", "Make a checkout with curl"))?.[1] ?? "";
    const terms = JSON.parse(sent.replace(/'\$\(\(.*?\)\)'/, "1900000000"));
    expect(v.parse(CreateCheckoutSchema, terms)).toMatchObject({ usdMicros: 140_000_000n, order: "8812" });
    for (const [file, title] of [
      ["quickstart", "Install"],
      ["api", "Install the SDK"],
    ] as const) {
      expect(sample(file, title)).toBe("npm install https://usepouch.xyz/sdk/pouch-sdk.tgz");
    }
    expect(sample("quickstart", "React button")).toContain("@pouch/sdk/react");
    expect(renderToStaticMarkup(<PayWithStocks href="https://a.example/x" />)).toMatch(
      /^<a href="https:\/\/a\.example\/x".*>Pay with stocks<\/a>$/,
    );
    expect(sample("quickstart", "A plain link")).toMatch(/^<a href="https:\/\/usepouch\.xyz\/checkout\/0x/);
  });

  // The JSON is compared with the server's own answers in apps/api/test-node/guide.test.ts.
  afterAll(() => {
    const left = samples.filter((s) => s.lang !== "json" && !checked.has(s.at)).map((s) => s.at);
    expect(left).toEqual([]);
  });
});

describe("what the guide says is so", () => {
  it("gives the limits the server keeps", () => {
    const usd = `$${MAX_ORDER_USDC / 1_000_000n}`;
    for (const words of [
      `"${MAX_ORDER_USDC}"\` (${usd})`,
      `| **Most per checkout** | ${usd} for now |`,
      `up to ${MAX_ORDER_TEXT} characters`,
      `from ${MIN_CHECKOUT_SECONDS} to ${MAX_CHECKOUT_SECONDS} seconds`,
      `more than ${WEBHOOK_TOLERANCE_SEC} seconds from your clock`,
    ]) {
      expect(everything).toContain(words);
    }
  });

  it("claims nothing that isn't so (brand.md §1.5 to §1.7)", () => {
    for (const no of [
      /partner/i,
      /\bshops?\b/i,
      /\bprofits?\b/i,
      /\bgains?\b/i,
      /coming soon/i,
      /unhackable|quantum-proof/i,
      /web3/i,
      /—/,
    ]) {
      expect(everything).not.toMatch(no);
    }
    expect(everything).toContain("None exists today");
    expect(everything).toContain("Not for US persons");
  });
});

describe("the pages", () => {
  const html = new Map(files.map((f) => [f, renderToStaticMarkup(<Guide file={f} />)]));
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it.each(GUIDE.map((p) => [p.file, p.path] as const))("%s: one heading, no serious accessibility issue", async (f) => {
    document.documentElement.lang = "en";
    document.title = "Pouch";
    document.body.innerHTML = html.get(f) ?? "";
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(document.querySelectorAll('.guide-side [aria-current="page"]')).toHaveLength(1);
    expect(html.get(f)).not.toMatch(/\sstyle="/);
    const { violations } = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } });
    expect(
      violations
        .filter((x) => x.impact === "serious" || x.impact === "critical")
        .map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
    ).toEqual([]);
  });

  it("every link leads to a screen, a part of a page that exists, or a file the site has", () => {
    const screens = new Set<string>(SCREENS.map((s) => s.path));
    const texts = ["/llms.txt", ...GUIDE.map((p) => `${p.path}.md`)];
    for (const [file, page] of html) {
      for (const [, href = ""] of page.matchAll(/href="([^"]*)"/g)) {
        if (href.startsWith("https://")) continue;
        const [path, part] = href.split("#");
        const target = path ? GUIDE.find((p) => p.path === path)?.file : file;
        if (path) expect(screens.has(path) || path === "/" || texts.includes(path), `${file}: ${href}`).toBe(true);
        if (part) expect(html.get(target as GuideFile), `${file}: ${href}`).toContain(`id="${part}"`);
      }
    }
  });

  it("gives no two parts of a page the same address", () => {
    for (const f of files) {
      const ids = parse(sourceOf(f)).blocks.flatMap((b) => (b.kind === "heading" ? [b.id] : []));
      expect(new Set(ids).size, f).toBe(ids.length);
    }
  });

  it("none of them may load code that can open an account's key", () => {
    for (const p of GUIDE) expect(KEYLESS).toContain(`${p.path.slice(1)}.html`);
  });
});

describe("the text copies, for people and for coding tools", () => {
  it("each page has one, with links that work from anywhere", async () => {
    expect(generateStaticParams().map((p) => p.text)).toEqual(files.slice(1).map((f) => `${f}.md`));
    for (const p of GUIDE) {
      const r =
        p.file === "overview"
          ? overviewFile()
          : await textFile(new Request("https://a.example"), { params: Promise.resolve({ text: `${p.file}.md` }) });
      const text = await r.text();
      expect(text).toBe(textOf(p.file));
      expect(text.includes(NOT_YET)).toBe(waiting);
      expect(text).not.toMatch(/\]\(\//);
      expect(text.length).toBeGreaterThanOrEqual(sourceOf(p.file).length);
    }
    const nowhere = await textFile(new Request("https://a.example"), { params: Promise.resolve({ text: "x.md" }) });
    expect(nowhere.status).toBe(404);
  });

  it("llms.txt follows llmstxt.org and lists them all", async () => {
    const text = await llmsFile().text();
    expect(text).toMatch(/^# Pouch\n\n> /);
    for (const p of GUIDE) expect(text).toContain(`- [${p.label}](https://usepouch.xyz${p.path}.md): `);
  });
});

describe("the Markdown it is written in", () => {
  it("reads each kind of block", () => {
    expect(
      parse(
        '# A\n\nOne\ntwo.\n\n## B c?\n\n- x\n- y\n\n1. z\n\n> Mind\n> this\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```js title="T"\n# not a heading\n\nend\n```\n',
      ),
    ).toEqual({
      title: "A",
      blocks: [
        { kind: "text", text: "One two." },
        { kind: "heading", level: 2, text: "B c?", id: "b-c" },
        { kind: "list", ordered: false, items: ["x", "y"] },
        { kind: "list", ordered: true, items: ["z"] },
        { kind: "note", text: "Mind this" },
        { kind: "table", head: ["a", "b"], rows: [["1", "2"]] },
        { kind: "code", lang: "js", title: "T", text: "# not a heading\n\nend" },
      ],
    });
    expect(idOf("6. Try it with one dollar")).toBe("6-try-it-with-one-dollar");
    expect(spans("Use `a` and **b** or [c](/d).").map((s) => s.kind)).toEqual([
      "text",
      "code",
      "text",
      "strong",
      "text",
      "link",
      "text",
    ]);
  });

  it("stops at anything it doesn't know", () => {
    for (const bad of [
      "No title",
      "# A\n\n<b>x</b>",
      "# A\n\n```js\nx\n```",
      '# A\n\n```js title="T"\nx',
      "# A\n\n| a | b |\n|---|---|\n| 1 |",
    ]) {
      expect(() => parse(bad), bad).toThrow();
    }
  });
});
