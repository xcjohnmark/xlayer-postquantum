import { textOf } from "../../components/guide/pages";

export const dynamic = "force-static";
export const GET = () =>
  new Response(textOf("overview"), { headers: { "content-type": "text/markdown; charset=utf-8" } });
