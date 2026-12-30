/**
 * Watches every stock's three prices while US markets are closed (plan 0.3.5): Chainlink's feed, the issuer's price and
 * the pool's price, now and averaged over 30 minutes. Read-only: it needs no key and sends nothing.
 *
 *   node scripts/checks/price_watch.mjs                 every 5 minutes until stopped
 *   node scripts/checks/price_watch.mjs --minutes 2     another interval
 *   node scripts/checks/price_watch.mjs --once          one sample
 *
 * Rows are added to scripts/checks/out/price-watch.csv, so it can be stopped and started again. Prices are US dollars
 * for one WRAPPED token with 8 decimals. An empty cell means that source gave no answer.
 */
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import { createPublicClient, http, parseAbi } from "viem";
import { xLayer } from "viem/chains";
import { CASH, STOCKS } from "../../packages/shared/src/addresses.ts";

const FILE = new URL("./out/price-watch.csv", import.meta.url);
const HEAD =
  "time,block,ticker,feedE8,feedUpdatedAt,issuerShareE8,multiplierWad,issuerE8,poolE8,poolTick,poolAvgTick30m,poolVsIssuerBps,feedVsIssuerBps\n";
const WAD = 10n ** 18n;

const abi = parseAbi([
  "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
  "function convertToAssets(uint256) view returns (uint256)",
  "function slot0() view returns (uint160, int24, uint16, uint16, uint16, uint8, bool)",
  "function observe(uint32[]) view returns (int56[], uint160[])",
]);
const client = createPublicClient({ chain: xLayer, transport: http(process.env.XLAYER_RPC_URL, { timeout: 20_000 }) });

/** The issuer's price for one share, read from the response's text so it is never a floating-point number (R1). */
async function issuerShareE8(ticker) {
  const res = await fetch(`https://api.backed.fi/api/v2/public/assets/${ticker}/price-data`, {
    signal: AbortSignal.timeout(15_000),
  });
  const found = res.ok && /"quote"\s*:\s*(\d+)(?:\.(\d+))?\s*[,}]/.exec(await res.text());
  if (!found) return undefined;
  return BigInt(found[1] + (found[2] ?? "").slice(0, 8).padEnd(8, "0"));
}

function poolE8(sqrtPrice, stock, cash) {
  const square = sqrtPrice * sqrtPrice;
  const scale = 10n ** 20n;
  return cash < stock ? (scale << 192n) / square : (scale * square) >> 192n;
}
const gapBps = (a, b) => (a !== undefined && b ? ((a - b) * 10_000n) / b : undefined);

async function sample() {
  const block = await client.getBlock();
  const [chain, issuer] = await Promise.all([
    client.multicall({
      blockNumber: block.number,
      contracts: STOCKS.flatMap((s) => [
        { address: s.feed ?? s.pool, abi, functionName: "latestRoundData" },
        { address: s.token, abi, functionName: "convertToAssets", args: [WAD] },
        { address: s.pool, abi, functionName: "slot0" },
        { address: s.pool, abi, functionName: "observe", args: [[1800, 0]] },
      ]),
    }),
    Promise.all(STOCKS.map((s) => issuerShareE8(s.ticker).catch(() => undefined))),
  ]);
  const rows = STOCKS.map((s, i) => {
    const [round, rate, slot, seen] = chain.slice(i * 4, i * 4 + 4).map((r) => r.result);
    const feed = s.feed ? round?.[1] : undefined;
    const share = issuer[i];
    const fair = share !== undefined && rate ? (share * rate) / WAD : undefined;
    const pool = slot ? poolE8(slot[0], s.token, CASH[s.poolCash]) : undefined;
    const average = seen ? (seen[0][1] - seen[0][0]) / 1800n : undefined;
    return [
      new Date().toISOString(),
      block.number,
      s.ticker,
      feed,
      s.feed ? round?.[3] : undefined,
      share,
      rate,
      fair,
      pool,
      slot?.[1],
      average,
      gapBps(pool, fair),
      gapBps(feed, fair),
    ];
  });
  mkdirSync(new URL("./out/", import.meta.url), { recursive: true });
  if (!existsSync(FILE)) appendFileSync(FILE, HEAD);
  appendFileSync(FILE, rows.map((r) => `${r.map((c) => c ?? "").join(",")}\n`).join(""));
  const missing = rows.filter((r) => r[7] === undefined || r[8] === undefined).map((r) => r[2]);
  console.log(`${rows[0][0]} block ${block.number}${missing.length ? `, no price: ${missing.join(" ")}` : ""}`);
}

const args = process.argv.slice(2);
const minutes = args.includes("--minutes") ? parseInt(args[args.indexOf("--minutes") + 1], 10) : 5;
if (!(minutes >= 1)) throw new Error("--minutes needs a whole number of at least 1");
for (;;) {
  // A failed sample is a gap in the file, never the end of the watch.
  await sample().catch((e) => {
    console.error(`${new Date().toISOString()} missed: ${e.shortMessage ?? e.message}`);
    if (args.includes("--once")) process.exitCode = 1;
  });
  if (args.includes("--once")) break;
  await new Promise((r) => setTimeout(r, minutes * 60_000));
}
