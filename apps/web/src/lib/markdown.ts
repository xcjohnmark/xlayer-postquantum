/**
 * The little Markdown the developer guide is written in (technical.md §13.5): headings, paragraphs, lists, tables,
 * notes and code. Anything else stops the build, so a page can't be published half understood.
 */

export type Block =
  | { kind: "heading"; level: 2 | 3; text: string; id: string }
  | { kind: "text" | "note"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "code"; lang: string; title: string; text: string };
export interface Page {
  title: string;
  blocks: Block[];
}
export type Span =
  | { kind: "text"; text: string }
  | { kind: "code"; text: string }
  | { kind: "strong"; text: string }
  | { kind: "link"; text: string; href: string };

/** "6. Try it with one dollar" is found at `#6-try-it-with-one-dollar`, as on GitHub. */
export const idOf = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, "")
    .replace(/ /g, "-");

const cells = (line: string) =>
  line
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

export function parse(source: string): Page {
  const lines = source.replace(/\r\n/g, "\n").trimEnd().split("\n");
  const title = /^# (.+)$/.exec(lines.shift() ?? "")?.[1];
  if (!title) throw new Error("A page starts with its title");
  const blocks: Block[] = [];
  /** Takes lines for as long as they match, without the part that matched. */
  const take = (like: RegExp) => {
    const got: string[] = [];
    while (lines[0] !== undefined && like.test(lines[0])) got.push((lines.shift() as string).replace(like, ""));
    return got;
  };
  while (lines.length) {
    const line = lines[0] as string;
    const heading = /^(##|###) (.+)$/.exec(line);
    const fence = /^```([a-z]+) title="([^"]+)"$/.exec(line);
    if (!line) lines.shift();
    else if (heading) {
      const text = heading[2] as string;
      blocks.push({ kind: "heading", level: heading[1] === "##" ? 2 : 3, text, id: idOf(text) });
      lines.shift();
    } else if (fence) {
      const end = lines.indexOf("```");
      if (end < 0) throw new Error(`Code that never ends: ${line}`);
      const [lang, name] = [fence[1] as string, fence[2] as string];
      blocks.push({
        kind: "code",
        lang,
        title: name,
        text: lines
          .splice(0, end + 1)
          .slice(1, -1)
          .join("\n"),
      });
    } else if (line.startsWith("> ")) blocks.push({ kind: "note", text: take(/^> /).join(" ") });
    else if (line.startsWith("- ")) blocks.push({ kind: "list", ordered: false, items: take(/^- /) });
    else if (/^\d+\. /.test(line)) blocks.push({ kind: "list", ordered: true, items: take(/^\d+\. /) });
    else if (line.startsWith("|")) {
      const [head, rule, ...rows] = take(/^(?=\|)/).map(cells);
      const even = rows.every((r) => r.length === head?.length);
      if (!head || !rule?.every((c) => /^-+$/.test(c)) || !even) throw new Error(`A table that isn't even: ${line}`);
      blocks.push({ kind: "table", head, rows });
    } else if (/^(?!```)[A-Z`*[]/.test(line)) blocks.push({ kind: "text", text: take(/^(?=\S)/).join(" ") });
    else throw new Error(`Not understood: ${line}`);
  }
  return { title, blocks };
}

/** A line of text, in parts. */
export function spans(text: string): Span[] {
  return text
    .split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/)
    .filter(Boolean)
    .map((s): Span => {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(s);
      if (link) return { kind: "link", text: link[1] as string, href: link[2] as string };
      if (/^`.+`$/.test(s)) return { kind: "code", text: s.slice(1, -1) };
      if (/^\*\*.+\*\*$/.test(s)) return { kind: "strong", text: s.slice(2, -2) };
      return { kind: "text", text: s };
    });
}
