/** The developer guide (technical.md §13.5, brand.md §10.5). Its words are Markdown, and tests run its code. */

import Link from "next/link";
import "../../styles/guide.css";
import { type Block, parse, spans } from "../../lib/markdown";
import { Lockup } from "../Logo";
import { CopyCode } from "./CopyCode";
import { GUIDE, type GuideFile, NOT_YET, sourceOf, waiting } from "./pages";

const Words = ({ text }: { text: string }) =>
  spans(text).map((s, i) => {
    const key = `${i}${s.text}`;
    if (s.kind === "code") return <code key={key}>{s.text}</code>;
    if (s.kind === "strong") return <b key={key}>{s.text}</b>;
    if (s.kind === "text") return s.text;
    if (s.href.startsWith("https://")) {
      return (
        <a key={key} href={s.href} target="_blank" rel="noopener noreferrer">
          {s.text}
        </a>
      );
    }
    // `/llms.txt` is a file, and a part of the same page needs no router.
    return /^#|\.txt$/.test(s.href) ? (
      <a key={key} href={s.href}>
        {s.text}
      </a>
    ) : (
      <Link key={key} prefetch={false} href={s.href}>
        {s.text}
      </Link>
    );
  });

/** Comments step back, so the code that matters stands out. */
const Code = ({ text, lang }: { text: string; lang: string }) =>
  lang === "js"
    ? // biome-ignore lint/suspicious/noArrayIndexKey: the page is built once and never reordered
      text.split(/((?<=^|\s)\/\/ .*)/m).map((s, i) => (s.startsWith("// ") ? <i key={`${i}${s}`}>{s}</i> : s))
    : text;

function Part({ block: b }: { block: Block }) {
  switch (b.kind) {
    case "heading": {
      const H = b.level === 2 ? "h2" : "h3";
      return (
        <H id={b.id}>
          <Words text={b.text} />
        </H>
      );
    }
    case "text":
      return (
        <p>
          <Words text={b.text} />
        </p>
      );
    case "note":
      return (
        <p className="guide-note">
          <Words text={b.text} />
        </p>
      );
    case "list": {
      const L = b.ordered ? "ol" : "ul";
      return (
        <L>
          {b.items.map((t) => (
            <li key={t}>
              <Words text={t} />
            </li>
          ))}
        </L>
      );
    }
    case "code":
      return (
        <figure className="guide-code">
          <figcaption>
            {b.title}
            <CopyCode text={b.text} what={b.title} />
          </figcaption>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling block must be reachable from the keyboard */}
          <section tabIndex={0} aria-label={b.title}>
            <pre>
              <code>
                <Code text={b.text} lang={b.lang} />
              </code>
            </pre>
          </section>
        </figure>
      );
    case "table": {
      const named = b.head.some(Boolean);
      return (
        <table>
          {named ? (
            <thead>
              <tr>
                {b.head.map((h, i) => (
                  <th key={h || i} scope="col">
                    {h || <span className="visually-hidden">Needed?</span>}
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {b.rows.map((r) => (
              <tr key={r[0]}>
                <th scope="row">
                  <Words text={(r[0] ?? "").replace(/^\*\*|\*\*$/g, "")} />
                </th>
                {r.slice(1).map((c, i) => (
                  <td key={`${b.head[i + 1]}${c}`}>
                    <Words text={c} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
  }
}

const Pages = ({ at }: { at: GuideFile }) => (
  <ul>
    {GUIDE.map((p) => (
      <li key={p.file}>
        <Link prefetch={false} href={p.path} aria-current={p.file === at ? "page" : undefined}>
          {p.label}
        </Link>
      </li>
    ))}
  </ul>
);

export function Guide({ file }: { file: GuideFile }) {
  const { title, blocks } = parse(sourceOf(file));
  const page = GUIDE.find((p) => p.file === file) as (typeof GUIDE)[number];
  const parts = blocks.filter((b) => b.kind === "heading" && b.level === 2);
  const [first, ...rest] = blocks;
  return (
    <div className="guide">
      <a className="guide-skip" href="#guide">
        Skip to the guide
      </a>
      <header className="guide-top">
        <div>
          <Link prefetch={false} href="/" aria-label="Pouch, the website">
            <Lockup height={26} />
          </Link>
          <Link prefetch={false} className="guide-name" href="/developers">
            Developers
          </Link>
        </div>
        <Link prefetch={false} className="btn btn-primary" href="/business">
          Business
        </Link>
      </header>
      <nav className="guide-side" aria-label="Developer guide">
        <Pages at={file} />
      </nav>
      <details className="guide-pick fold">
        <summary>{page.label}</summary>
        <nav aria-label="Developer guide, pages">
          <Pages at={file} />
        </nav>
      </details>
      <main id="guide" className="guide-main">
        <h1>{title}</h1>
        {first ? (
          <div className="guide-lead">
            <Part block={first} />
          </div>
        ) : null}
        {waiting ? (
          <p className="banner" role="status">
            {NOT_YET}
          </p>
        ) : null}
        {rest.map((b, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the page is built once and never reordered
          <Part key={i} block={b} />
        ))}
        <footer>
          <a href={`${page.path}.md`}>This page as plain text</a>
          <span>Built on X Layer</span>
        </footer>
      </main>
      <nav className="guide-parts" aria-label="On this page">
        <h2>On this page</h2>
        <ul>
          {parts.map((b) =>
            b.kind === "heading" ? (
              <li key={b.id}>
                <a href={`#${b.id}`}>{b.text}</a>
              </li>
            ) : null,
          )}
        </ul>
      </nav>
    </div>
  );
}

/** Unlike the app's own screens, these pages are meant to be found. */
export const guideMeta = (file: GuideFile) => {
  const page = GUIDE.find((p) => p.file === file) as (typeof GUIDE)[number];
  const { title } = parse(sourceOf(file));
  return {
    title: file === "overview" ? "Developers" : `${title} · Developers`,
    description: `${page.about}.`,
    robots: { index: true, follow: true },
    alternates: { canonical: `https://usepouch.xyz${page.path}`, types: { "text/markdown": `${page.path}.md` } },
  };
};
