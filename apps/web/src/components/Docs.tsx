/** A page of the public docs (brand.md §10.4). It is made while the site is built: nothing of it runs in the browser. */

import type { Token, Tokens } from "marked";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { FEE_TO } from "../lib/api";
import {
  anchor,
  type DocLink,
  docGroups,
  docHref,
  docPages,
  docPath,
  docSummary,
  docTokens,
  HOME,
  plain,
} from "../lib/docs";
import { Lockup } from "./Logo";

/** The files keep straight marks, which are easier to edit; the page shows curly ones. */
const curly = (s: string) =>
  s
    .replace(/(\w)'(\w)/g, "$1’$2")
    .replace(/(^|[\s(])"/g, "$1“")
    .replace(/"/g, "”");

const Inline = ({ tokens }: { tokens: Token[] | undefined }): ReactNode =>
  tokens?.map((t, i) => {
    const key = `${i}${t.raw}`;
    if (t.type === "strong")
      return (
        <b key={key}>
          <Inline tokens={t.tokens} />
        </b>
      );
    if (t.type === "codespan") return <code key={key}>{t.text}</code>;
    if (t.type === "link") {
      const href = docHref(t.href);
      return href.startsWith("/") ? (
        <Link key={key} prefetch={false} href={href}>
          <Inline tokens={t.tokens} />
        </Link>
      ) : (
        <a key={key} href={href} rel="noopener noreferrer">
          <Inline tokens={t.tokens} />
        </a>
      );
    }
    if (t.type === "text" || t.type === "escape") return curly(t.text);
    throw new Error(`The docs can't show ${t.type}: ${t.raw}`);
  });

const Cells = ({ cells, head }: { cells: Tokens.TableCell[]; head?: boolean }) =>
  cells.map((c, i) => {
    const key = `${i}${c.text}`;
    return head ? (
      <th key={key} scope="col">
        <Inline tokens={c.tokens} />
      </th>
    ) : (
      <td key={key}>
        <Inline tokens={c.tokens} />
      </td>
    );
  });

const Blocks = ({ tokens }: { tokens: Token[] }): ReactNode =>
  tokens.map((t, i) => {
    const key = `${i}${t.raw.slice(0, 40)}`;
    switch (t.type) {
      case "space":
        return null;
      case "heading": {
        const words = <Inline tokens={t.tokens} />;
        if (t.depth === 1) return <h1 key={key}>{words}</h1>;
        return (
          <h2 key={key} id={anchor(plain(t))}>
            {words}
          </h2>
        );
      }
      case "paragraph":
        return (
          <p key={key}>
            <Inline tokens={t.tokens} />
          </p>
        );
      case "list": {
        const items = (t as Tokens.List).items.map((item) => (
          <li key={item.raw}>
            <Inline tokens={item.tokens.flatMap((x) => ("tokens" in x && x.tokens ? x.tokens : []))} />
          </li>
        ));
        return t.ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>;
      }
      case "code":
        return (
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling block must be reachable from the keyboard
          <pre key={key} className="codeblock" tabIndex={0}>
            <code>{t.text}</code>
          </pre>
        );
      case "table": {
        const { header, rows } = t as Tokens.Table;
        return (
          <table key={key}>
            <thead>
              <tr>
                <Cells cells={header} head />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.map((c) => c.text).join()}>
                  <Cells cells={r} />
                </tr>
              ))}
            </tbody>
          </table>
        );
      }
      default:
        throw new Error(`The docs can't show ${t.type}: ${t.raw}`);
    }
  });

const Contents = ({ at }: { at: string }) =>
  docGroups().map((g) => (
    <div key={g.title ?? ""}>
      {g.title ? <p>{g.title}</p> : null}
      {g.pages.map((p) => (
        <Link key={p.slug} prefetch={false} href={docPath(p.slug)} aria-current={p.slug === at ? "page" : undefined}>
          {p.title}
        </Link>
      ))}
    </div>
  ));

export function docMetadata(slug: string): Metadata {
  const title = docPages().find((p) => p.slug === slug)?.title ?? "";
  return {
    title: { absolute: `${title} · Pouch docs` },
    description: docSummary(slug),
    robots: { index: true, follow: true },
    alternates: { canonical: `https://usepouch.xyz${docPath(slug)}` },
  };
}

export function DocPage({ slug }: { slug: string }) {
  const pages = docPages();
  const next: DocLink | undefined = pages[pages.findIndex((p) => p.slug === slug) + 1];
  return (
    <div className="docs">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header>
        <Link prefetch={false} href="/" aria-label="Pouch, the website">
          <Lockup height={26} />
        </Link>
        <Link prefetch={false} href={docPath(HOME)}>
          Docs
        </Link>
        <Link prefetch={false} className="btn" href="/home">
          Open app
        </Link>
      </header>
      <details className="docs-menu">
        <summary>All pages</summary>
        <nav aria-label="All pages">
          <Contents at={slug} />
        </nav>
      </details>
      <nav className="docs-side" aria-label="Docs">
        <Contents at={slug} />
      </nav>
      <main id="main">
        {FEE_TO ? null : (
          <p className="docs-note">Payments aren’t switched on yet. These pages are ready for when they are.</p>
        )}
        <Blocks tokens={docTokens(slug)} />
        {next ? (
          <p className="docs-next">
            Next:{" "}
            <Link prefetch={false} href={docPath(next.slug)}>
              {next.title}
            </Link>
          </p>
        ) : null}
      </main>
    </div>
  );
}
