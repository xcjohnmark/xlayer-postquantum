/**
 * The public docs (brand.md §10.4), read from docs/public while the site is built. They are plain Markdown with a
 * SUMMARY.md, the way GitBook keeps them, so they could move there as they are.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { lexer, type Token } from "marked";

export interface DocLink {
  slug: string;
  title: string;
}
/** A page that is written elsewhere, like the developer guide, has no slug. */
export interface DocEntry {
  slug?: string | undefined;
  title: string;
  href: string;
}
export interface DocGroup {
  title?: string;
  pages: DocEntry[];
}

const read = (file: string) => {
  // The build runs in apps/web, the tests at the top of the repository.
  const at = ["../../docs/public", "docs/public"].map((d) => join(process.cwd(), d, file)).find(existsSync);
  if (!at) throw new Error(`docs/public/${file} is missing`);
  return readFileSync(at, "utf8");
};

/** README.md is the first page, at /docs. */
export const HOME = "README";
export const docPath = (slug: string) => (slug === HOME ? "/docs" : `/docs/${slug}`);

/** The pages in their order, from SUMMARY.md. */
export function docGroups(): DocGroup[] {
  const groups: DocGroup[] = [{ pages: [] }];
  for (const line of read("SUMMARY.md").split(/\r?\n/)) {
    const title = /^## (.+)$/.exec(line)?.[1];
    if (title) groups.push({ title, pages: [] });
    const [, name, to] = /^\* \[(.+)\]\((.+)\)$/.exec(line) ?? [];
    if (name && to) groups.at(-1)?.pages.push({ title: name, slug: /^(.+)\.md$/.exec(to)?.[1], href: docHref(to) });
  }
  return groups;
}
/** The pages written in docs/public, in their order. */
export const docPages = (): DocLink[] =>
  docGroups().flatMap((g) => g.pages.flatMap(({ slug, title }) => (slug ? [{ slug, title }] : [])));

export const docTokens = (slug: string): Token[] => lexer(read(`${slug}.md`));

/** The words of a token, without their marks. */
export const plain = (t: Token): string =>
  "tokens" in t && t.tokens ? t.tokens.map(plain).join("") : "text" in t ? String(t.text) : "";

/** The address of a heading, as GitHub and GitBook make it. */
export const anchor = (words: string) =>
  words
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");

/** The first lines of a page, for search results. */
export function docSummary(slug: string): string {
  const first = docTokens(slug).find((t) => t.type === "paragraph");
  return first ? plain(first) : "";
}

/** Where a link in the docs leads on this site. */
export function docHref(href: string): string {
  const page = /^([\w-]+)\.md(#[\w-]+)?$/.exec(href);
  if (page?.[1]) return `${docPath(page[1])}${page[2] ?? ""}`;
  return href.startsWith("https://usepouch.xyz/") ? href.slice("https://usepouch.xyz".length) : href;
}

/** Every address in the docs: each page, and each heading on it. */
export const docPlaces = (): string[] =>
  docPages().flatMap(({ slug }) => [
    docPath(slug),
    ...docTokens(slug)
      .filter((t) => t.type === "heading" && t.depth === 2)
      .map((t) => `${docPath(slug)}#${anchor(plain(t))}`),
  ]);
