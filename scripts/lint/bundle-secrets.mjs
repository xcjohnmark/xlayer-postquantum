// R24 bundle scan (plan 8.6.2, TC8.6): fails when a built bundle contains a provider key or the name of a server
// secret. Usage: node scripts/lint/bundle-secrets.mjs <dir> [<dir> …]. The secret names come from the `// secrets`
// block of apps/api/src/env.ts, so a new Worker secret is covered without editing this file.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

export function secretNames(envSource) {
  const block = envSource.split("// secrets")[1]?.split("}")[0] ?? "";
  return [...block.matchAll(/^\s*([A-Z][A-Z0-9_]+)\??:/gm)].map((m) => m[1]);
}

export const KEY_PATTERNS = [
  { name: "a private key block", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "an Alchemy key in a URL", re: /alchemy(?:api)?\.(?:com|io)\/(?:v2|nft\/v\d)\/[A-Za-z0-9_-]{16,}/ },
  { name: "a CDP RPC or Paymaster key in a URL", re: /api\.developer\.coinbase\.com\/rpc\/v\d\/[a-z-]+\/[A-Za-z0-9_-]{16,}/ },
  { name: "a CDP API key id", re: /organizations\/[0-9a-f-]{36}\/apiKeys\/[0-9a-f-]{36}/ },
  { name: "a webhook signing secret", re: /whsec_[0-9a-f]{32,}/ },
  { name: "an AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "a GitHub token", re: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { name: "a Stripe live key", re: /\b[sr]k_live_[A-Za-z0-9]{20,}\b/ },
  { name: "a raw private key", re: /private_?key["']?\s*[:=]\s*["']0x[0-9a-fA-F]{64}["']/i },
];

const TEXT = /\.(js|mjs|cjs|html|css|json|txt|map|webmanifest|svg|xml)$/i;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (TEXT.test(name) || name === "_headers" || name === "_redirects") yield p;
  }
}

export function scan(dirs, names) {
  const found = [];
  const nameRes = names.map((n) => ({ name: `the secret name ${n}`, re: new RegExp(`\\b${n}\\b`) }));
  for (const dir of dirs) {
    for (const file of walk(dir)) {
      const text = readFileSync(file, "utf8");
      for (const { name, re } of [...KEY_PATTERNS, ...nameRes]) {
        if (re.test(text)) found.push(`${relative(root, file)}: ${name}`);
      }
    }
  }
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dirs = process.argv.slice(2);
  if (dirs.length === 0) {
    console.error("usage: node scripts/lint/bundle-secrets.mjs <dir> [<dir> …]");
    process.exit(2);
  }
  // The API isn't in this repo yet. Once its env.ts exists, its secret names must be readable.
  const env = join(root, "apps/api/src/env.ts");
  const names = existsSync(env) ? secretNames(readFileSync(env, "utf8")) : [];
  if (existsSync(env) && names.length === 0) throw new Error("no secret names found in apps/api/src/env.ts");
  const found = scan(dirs, names);
  if (found.length) {
    console.error(`R24: secrets in the bundle:\n${found.join("\n")}`);
    process.exit(1);
  }
  console.log(`R24 bundle scan: ${dirs.join(", ")} clean (${names.length} secret names, ${KEY_PATTERNS.length} key patterns).`);
}
