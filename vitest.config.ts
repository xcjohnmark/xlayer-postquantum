import { defineConfig } from "vitest/config";

// Root Vitest runs the packages and the Node-only app tests (apps/*/test-node). The Worker tests in apps/api/test run
// inside workerd through @cloudflare/vitest-plugin (`npm run test -w @app/api`). The wallet's component tests are
// .tsx, rendered to HTML with react-dom/server (no browser), so JSX uses React's automatic runtime here.
export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    include: ["packages/**/test/**/*.test.ts", "apps/*/test-node/**/*.test.{ts,tsx}"],
  },
});
