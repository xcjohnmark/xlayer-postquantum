import type { Stage } from "./Stages";

/** What Pouch does, one thing at a time. Each has a panel to press and a page that explains it. */
export const EXPLORE: readonly Stage[] = [
  {
    title: "Pay",
    text: "Type an amount in dollars. Pouch sells only enough stock to cover it, and shows what you keep before you confirm.",
    more: { href: "/docs/pay", label: "How paying works" },
    show: "pay",
  },
  {
    title: "Send",
    text: "Give someone the stock itself. Nothing is sold, so it works on weekends too.",
    more: { href: "/docs/pay#send-a-stock", label: "How sending works" },
    show: "send",
  },
  {
    title: "Bring your stocks in",
    text: "Connect OKX Wallet once and tick what to move. Or send xStocks on X Layer to your address from any wallet or exchange.",
    more: { href: "/docs/bring", label: "Every way in" },
    show: "pick",
  },
  {
    title: "See how you’re doing",
    text: "One chart for everything you hold, and one for each stock. Only the market moves the line. What you spend doesn’t.",
    more: { href: "/docs/hours#charts", label: "How the charts work" },
    show: "stock",
  },
  {
    title: "Take payments",
    text: "Show a code at the counter, or put a button on your website. You receive dollars and pay no fee.",
    more: { href: "/developers", label: "Add it to your website" },
    show: "till",
  },
];
