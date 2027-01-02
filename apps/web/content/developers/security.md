# Security

What protects a payment, what each of your keys can do, and how to check Pouch's work yourself.

## Payments are signed with a post-quantum key

A large enough quantum computer could work out the key behind most wallets. None exists today, but people keep savings for years.

So a Pouch account, yours included, accepts only post-quantum signatures: ML-DSA-65, a NIST standard. X Layer's built-in verifier checks each one before any money moves. No other key can move the money in your account, and that includes Pouch's.

It protects who can move money out of an account. It doesn't change X Layer itself or the dollar and stock tokens, which still rely on ordinary signatures.

## What each key can do

| Key | If someone steals it | What to do |
|---|---|---|
| **API key** | They can make checkouts that pay you, and read yours. They can't move money | **Replace API key** in Business. The old one stops at once |
| **Signing secret** | They can send your server a false "paid" message | **Save address** again in Business for a new secret, and check recent orders with `getCheckout` |
| **Your Pouch passkey** | They need your unlocked device as well. With both, they can spend from your account | Use your recovery code in the app |

Your server only ever needs the first two. Never put a recovery code on a server.

For a large order, do both: check the message, then ask `getCheckout` before you send the goods.

## Nobody can change a checkout

The ID in a checkout's link is the fingerprint of your signed profile, the amount, the order, the return address and the expiry. Change any of them and the ID changes too, so an edited checkout has a different link.

It's checked twice:

- **On your server.** The SDK works out the ID itself, and refuses an answer that doesn't match your account and order.
- **On the customer's device.** Before it shows anything, the customer's Pouch works out the ID again and checks your post-quantum signature on your profile.

So neither someone who edits a link nor Pouch's own server can change who is paid.

**Without the SDK:** the ID is the keccak-256 hash of these values, ABI-encoded in this order.

| Value | Type |
|---|---|
| `"pouch.checkout"` | string |
| `business` | bytes32 |
| `usdMicros` | uint256 |
| `order` | string |
| `returnUrl` | string, empty if there is none |
| `expiry` | uint64 |
| `salt` | bytes32 |

## Check a payment on X Layer

You don't have to take Pouch's word for it. This asks X Layer how many dollars a transaction brought to your account. It uses [viem](https://viem.sh), and needs no key:

```js title="Check a payment"
import { createPublicClient, erc20Abi, http, parseEventLogs } from "viem";

const DOLLARS = [
  "0xb6ceceab302e2e4948951ee7843fc24e92933061", // USDC
  "0x4ae46a509f6b1d9056937ba4500cb143933d2dc8", // USDG
  "0x779ded0c9e1022225f8e0630b35a9b54be713736", // USDT0
];
const xlayer = createPublicClient({ transport: http("https://rpc.xlayer.tech") });

async function dollarsReceived(txHash, account) {
  const { status, logs } = await xlayer.getTransactionReceipt({ hash: txHash });
  if (status !== "success") return 0n;
  return parseEventLogs({ abi: erc20Abi, eventName: "Transfer", logs })
    .filter((t) => DOLLARS.includes(t.address.toLowerCase()))
    .filter((t) => t.args.to.toLowerCase() === account.toLowerCase())
    .reduce((sum, t) => sum + t.args.value, 0n);
}
// 140000000n is $140. It must equal usdMicros in Pouch's message.
```

Count each transaction once, for one order.

## What Pouch stores

For each checkout: the amount, your order number, the return address and, once paid, the transaction. Anyone with the link can read it, so never put a customer's name, email or address in `order`.

Payments on X Layer are public, like every payment there.

## Found a problem?

[Open an issue](https://github.com/xcjohnmark/xlayer-postquantum/issues). It's public, so leave out keys and secrets. All of Pouch's [code](https://github.com/xcjohnmark/xlayer-postquantum) is there to read.
