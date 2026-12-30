import { Gallery } from "./Gallery";

export const metadata = { title: "Gallery" };

/**
 * Development-only component gallery (plan 8.4.4): the components with sample values, at every market state. This
 * file is a page only when NEXT_PUBLIC_GALLERY=1 (next.config.ts pageExtensions), so production never ships it.
 */
export default function Page() {
  return <Gallery />;
}
