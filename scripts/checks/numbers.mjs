// Pouch's real numbers, read from X Layer (plan H.3.2). Sends nothing.
//   node scripts/checks/numbers.mjs <relayer address> [the team's own accounts...]
// It finds every transaction the relayer ever sent, reads what each one did from Pouch accounts' own events, and writes
// apps/web/src/numbers.json, which usepouch.xyz/numbers shows. Payments by or to the team's own accounts are marked,
// and never counted as someone else's.
import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, http, isAddress, parseEventLogs } from "viem";

const root = new URL("../..", import.meta.url);
const shared = readFileSync(new URL("packages/shared/src/abi/quantumAccount.ts", root), "utf8");
const implementation = /IMPLEMENTATION_ADDRESS = "0x([0-9a-f]{40})"/.exec(shared)[1];
const code = `0x363d3d373d3d3d363d73${implementation}5af43d82803e903d91602b57fd5bf3`;
const cash = new Set(
  [...readFileSync(new URL("packages/shared/src/addresses.ts", root), "utf8").matchAll(/^\s+usd\w+: "(0x[0-9a-fA-F]{40})"/gm)].map(
    (m) => m[1].toLowerCase(),
  ),
);
const abi = [
  { type: "event", name: "Paid", inputs: [["paymentId", "bytes32", true], ["token", "address", true], ["to", "address", true], ["amount", "uint256"], ["fee", "uint256"], ["feeTo", "address"], ["nonce", "uint256"]].map(([name, type, indexed = false]) => ({ name, type, indexed })) },
];

const [relayer, ...team] = process.argv.slice(2).map((a) => a.toLowerCase());
if (![relayer, ...team].every((a) => a && isAddress(a)) || cash.size !== 3) {
  console.error("Usage: node scripts/checks/numbers.mjs <relayer address> [team account addresses...]");
  process.exit(1);
}
const own = new Set(team);
const client = createPublicClient({ transport: http(process.env.XLAYER_RPC_URL ?? "https://rpc.xlayer.tech", { retryCount: 8, retryDelay: 500 }) });
const sentBy = (blockNumber) => client.getTransactionCount({ address: relayer, blockNumber });

/** The blocks where the relayer's count of sent transactions went up, found by halving. */
async function blocks(from, to, atFrom, atTo) {
  if (atFrom === atTo) return [];
  if (to - from === 1n) return [to];
  const middle = (from + to) / 2n;
  const at = await sentBy(middle);
  return [...(await blocks(from, middle, atFrom, at)), ...(await blocks(middle, to, at, atTo))];
}

const head = await client.getBlock();
const first = BigInt(process.env.FROM_BLOCK ?? 79_878_000);
const found = await blocks(first, head.number, await sentBy(first), await sentBy(head.number));
const payments = [];
for (const blockNumber of found) {
  const block = await client.getBlock({ blockNumber, includeTransactions: true });
  for (const tx of block.transactions.filter((t) => t.from.toLowerCase() === relayer)) {
    const { logs } = await client.getTransactionReceipt({ hash: tx.hash });
    for (const e of parseEventLogs({ abi, logs })) {
      const account = e.address.toLowerCase();
      // Any contract can log a look-alike event. Only a Pouch account's own counts.
      if ((await client.getCode({ address: account })) !== code) continue;
      const to = e.args.to.toLowerCase();
      const dollars = cash.has(e.args.token.toLowerCase());
      payments.push({
        tx: tx.hash,
        time: Number(block.timestamp),
        account,
        kind: to === account ? "kept" : dollars ? "paid" : "sent",
        usdcRaw: dollars && to !== account ? e.args.amount.toString() : "0",
        team: own.has(account) || own.has(to),
      });
    }
  }
}
const out = { asOf: Number(head.timestamp), block: head.number.toString(), relayer, payments };
writeFileSync(new URL("apps/web/src/numbers.json", root), `${JSON.stringify(out, null, 2)}\n`);
console.log(`${payments.length} payments, ${payments.filter((p) => !p.team).length} by other people, in ${found.length} blocks`);
