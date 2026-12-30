import type { NextConfig } from "next";

/**
 * Pouch Wallet is a static export (technical.md §3.2): no server rendering, every byte of data comes from the API in
 * the browser. Security headers and the CSP (with the hashes of Next's inline scripts) are written into `out/_headers`
 * by scripts/postbuild.mjs (plan 8.5.2, decision 8.5.3).
 */
const config: NextConfig = {
  output: "export",
  trailingSlash: false,
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  images: { unoptimized: true },
  transpilePackages: ["@app/shared"],
  // `page.gallery.tsx` is a page only in gallery builds (plan 8.4.4): `NEXT_PUBLIC_GALLERY=1 npm run build -w @app/web`.
  pageExtensions: process.env.NEXT_PUBLIC_GALLERY === "1" ? ["gallery.tsx", "tsx", "ts"] : ["tsx", "ts"],
  // Type checking runs in `npm run typecheck` with the repo's TypeScript, not inside `next build`.
  typescript: { ignoreBuildErrors: true },
};

export default config;
