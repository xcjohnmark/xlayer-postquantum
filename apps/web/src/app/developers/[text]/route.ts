import { GUIDE, textOf } from "../../../components/guide/pages";

/** `/developers/quickstart.md` and the rest: each page as plain text. Written as files when the site is built. */
export const dynamic = "force-static";
export const dynamicParams = false;

const files = GUIDE.filter((p) => p.file !== "overview");
export const generateStaticParams = () => files.map((p) => ({ text: `${p.file}.md` }));

export async function GET(_: Request, { params }: { params: Promise<{ text: string }> }) {
  const { text } = await params;
  const page = files.find((p) => `${p.file}.md` === text);
  if (!page) return new Response("Nothing here.", { status: 404 });
  return new Response(textOf(page.file), { headers: { "content-type": "text/markdown; charset=utf-8" } });
}
