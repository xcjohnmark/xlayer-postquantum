import type { Stage } from "./Stages";

/** What Pouch does, one thing at a time. Each is a screen that works, and a page that explains it. */
export const EXPLORE: readonly Stage[] = [
  {
    title: "Pay",
    text: "Pay anyone in dollars. Pouch sells only what the payment needs, and the rest stays in stock.",
    start: "check",
    steps: [{ tap: "Pay $24.00", wait: 2_200 }],
  },
  {
    title: "Send",
    text: "Give someone the stock itself. Nothing is sold, so it works on weekends too.",
    start: "send",
    steps: [
      { tap: "Continue", wait: 1_800 },
      { tap: "Send 2.5 NVDA", wait: 1_600 },
    ],
  },
  {
    title: "Bring your stocks in",
    text: "Move them from OKX Wallet in a few taps, or from any wallet or exchange that sends xStocks on X Layer.",
    start: "pick",
    steps: [{ tap: "Move", wait: 2_000 }],
  },
  {
    title: "See how you’re doing",
    text: "A chart for everything you hold and one for each stock, read straight from X Layer.",
    start: "stock",
    steps: [{ hold: [0.25, 0.8], wait: 1_600 }],
  },
  {
    title: "Take payments",
    text: "Show a code at the counter, or add a button to your website. You receive dollars and pay no fee.",
    more: { href: "/developers", label: "Add it to your website" },
    start: "till",
    steps: [],
  },
];

export const STEPS: readonly Stage[] = [
  {
    title: "Create your account",
    text: "One passkey and one recovery code.",
    start: "passkey",
    steps: [{ tap: "Create passkey", wait: 1_200 }],
  },
  {
    title: "Bring your stocks",
    text: "From OKX Wallet, another wallet or an exchange.",
    start: "where",
    steps: [
      { tap: "In OKX Wallet", wait: 1_000 },
      { tap: "Connect", wait: 1_200 },
      { tap: "Move", wait: 1_100 },
    ],
  },
  {
    title: "Pay",
    text: "Type an amount, see what you keep, confirm.",
    start: "amount",
    steps: [
      { tap: "2", wait: 1_000 },
      { tap: "4", wait: 250 },
      { tap: "Continue", wait: 900 },
      { tap: "Pay $24.00", wait: 1_300 },
    ],
  },
];
