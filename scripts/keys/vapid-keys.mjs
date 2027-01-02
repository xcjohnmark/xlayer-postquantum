#!/usr/bin/env node
// Generates the VAPID key pair for Web Push on your own machine. Nothing is written to disk.
//
//   cd apps/api && node ../../scripts/keys/vapid-keys.mjs | npx wrangler secret put VAPID_PRIVATE_KEY
//
// In Windows PowerShell wrap it in cmd /c "...", as docs/setup-plan.md does: its own pipe can add a character in front.
//
// The private key goes straight from this script into Cloudflare through the pipe, so it is never shown or saved.
// The public key is printed to the terminal (stderr): put it in apps/api/wrangler.toml as VAPID_PUBLIC_KEY.
const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const b64u = (bytes) => Buffer.from(bytes).toString("base64url");
const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
const publicKey = b64u(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
process.stderr.write(`VAPID_PUBLIC_KEY = "${publicKey}"\n`);
process.stdout.write(d);
