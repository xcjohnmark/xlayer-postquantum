import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
// The design system is imported from the design record itself, so the app never drifts from it (brand.md §12).
import "../../../../docs/brand/system/tokens.colors.css";
import "../../../../docs/brand/system/tokens.foundations.css";
import "../../../../docs/brand/system/components.css";
// Self-hosted fonts, SIL OFL 1.1 (brand.md §5.1; plan 8.3.2).
import "@fontsource-variable/geist/wght.css";
import "@fontsource-variable/geist-mono/wght.css";
import "@fontsource-variable/fraunces/opsz.css";
import "../styles/app.css";
import { AppFrame } from "../components/AppFrame";
import { Providers } from "../components/Providers";

export const metadata: Metadata = {
  title: { default: "Pouch", template: "%s · Pouch" },
  description: "Your stocks, spendable.",
  applicationName: "Pouch",
  manifest: "/manifest.webmanifest",
  // Only the public site (app/page.tsx) belongs in search results; pay links and wallet screens don't.
  robots: { index: false },
  referrer: "strict-origin-when-cross-origin",
  formatDetection: { telephone: false, email: false, address: false },
  // The sky cap runs under the status bar (it pads by the safe area), as on the design's phone frames.
  appleWebApp: { capable: true, title: "Pouch", statusBarStyle: "black-translucent" },
  // brand.md §11: copied from docs/brand/logo/final by scripts/icons.mjs.
  icons: {
    icon: [
      { url: "/icons/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

/** The page colour behind the browser's own bars (brand.md §11, --color-bg-page). boot.js follows Settings › Appearance. */
export const THEME_COLOR = { light: "#F3F6F9", dark: "#0A1015" } as const;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // boot.js sets data-theme and data-market on <html> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script src="/boot.js" />
      </head>
      <body className="pouch">
        <Providers>
          <AppFrame>{children}</AppFrame>
        </Providers>
      </body>
    </html>
  );
}
