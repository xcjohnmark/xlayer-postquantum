/** The developer guide's pages, in order (technical.md §13.5). Their words are in `content/developers`. */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FEE_TO } from "../../lib/api";

export const GUIDE = [
  { file: "overview", path: "/developers", label: "Overview", about: "What you receive, what it costs and its limits" },
  {
    file: "quickstart",
    path: "/developers/quickstart",
    label: "Quickstart",
    about: "From an API key to an order marked paid",
  },
  {
    file: "webhooks",
    path: "/developers/webhooks",
    label: "Webhooks",
    about: "The signed message your server gets when you're paid",
  },
  {
    file: "api",
    path: "/developers/api",
    label: "API reference",
    about: "Every call, field and error, and the JavaScript SDK",
  },
  {
    file: "security",
    path: "/developers/security",
    label: "Security",
    about: "What each key can do, and how to check a payment on X Layer",
  },
] as const;
export type GuidePage = (typeof GUIDE)[number];
export type GuideFile = GuidePage["file"];

/** Said on every page, and in every text copy, until payments are on. */
export const NOT_YET = "Pouch payments aren't switched on yet. This guide is ready for when they are.";
export const waiting = !FEE_TO;

/** Read when the site is built, from this app's folder, or from the repository's when tests run. */
const folder = ["", "apps/web"].map((d) => join(process.cwd(), d, "content/developers")).find(existsSync);

export const sourceOf = (file: GuideFile) => readFileSync(join(folder ?? "", `${file}.md`), "utf8");

const SITE = "https://usepouch.xyz";

/** The page as plain text, for people and tools that want it. Its links work from anywhere. */
export function textOf(file: GuideFile): string {
  const text = sourceOf(file).replace(/\]\((\/[^)]*)\)/g, (_, to: string) => {
    const [path, part] = to.split("#");
    const own = GUIDE.some((p) => p.path === path);
    return `](${SITE}${path}${own ? ".md" : ""}${part ? `#${part}` : ""})`;
  });
  return waiting ? text.replace("\n\n", `\n\n> ${NOT_YET}\n\n`) : text;
}

/** https://llmstxt.org: what this site is, and where its pages are as text. */
export const llms = () => `# Pouch

> Pouch lets people spend tokenized stocks (xStocks) on X Layer like cash, from an account that only post-quantum signatures can move. Businesses take payments with it: the customer pays from stocks or dollars, and the business receives dollars.
${waiting ? `\n${NOT_YET}\n` : ""}
- Amounts are text in millionths of a dollar, never floating-point numbers.
- The API key and the signing secret belong on a server, never in a web page.
- Mark an order paid only from a verified \`payment.settled\` message or from \`getCheckout\`.
- There is no test mode. Every checkout is for real money.

## Developer guide

${GUIDE.map((p) => `- [${p.label}](${SITE}${p.path}.md): ${p.about}`).join("\n")}

## Optional

- [Code](https://github.com/xcjohnmark/xlayer-postquantum): the contracts, the API, the SDK and the app
`;
