import type { Stage } from "./Stages";

/** What Pouch does, one thing at a time. Each is a screen that works, and a page that explains it. */
export const EXPLORE: readonly Stage[] = [
  {
    title: "Pay",
    text: "Type an amount in dollars. Pouch sells only enough stock to cover it, and shows what you keep before you confirm.",
    more: { href: "/docs/pay", label: "How paying works" },
    start: "check",
    steps: [{ tap: "Pay $24.00", wait: 2_200 }],
  },
  {
    title: "Send",
    text: "Give someone the stock itself. Nothing is sold, so it works on weekends too.",
    more: { href: "/docs/pay#send-a-stock", label: "How sending works" },
    start: "send",
    steps: [
      { tap: "Continue", wait: 1_800 },
      { tap: "Send 2.5 NVDA", wait: 1_600 },
    ],
  },
  {
    title: "Bring your stocks in",
    text: "Connect OKX Wallet once and tick what to move. Or send xStocks on X Layer to your address from any wallet or exchange.",
    more: { href: "/docs/bring", label: "Every way in" },
    start: "pick",
    steps: [{ tap: "Move", wait: 2_000 }],
  },
  {
    title: "See how you’re doing",
    text: "One chart for everything you hold, and one for each stock. Only the market moves the line. What you spend doesn’t.",
    more: { href: "/docs/hours#charts", label: "How the charts work" },
    start: "stock",
    steps: [{ hold: [0.25, 0.8], wait: 1_600 }],
  },
  {
    title: "Take payments",
    text: "Show a code at the counter, or put a button on your website. You receive dollars and pay no fee.",
    more: { href: "/docs/developers", label: "Add it to your website" },
    start: "till",
    steps: [],
  },
];

export const STEPS: readonly Stage[] = [
  {
    title: "Create your account",
    text: "Lock it with your face or fingerprint, then save a recovery code.",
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
