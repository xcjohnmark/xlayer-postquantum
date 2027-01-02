/** The questions people ask first (brand.md §10.4). The app's own Help has the rest. */
export const QUESTIONS = [
  {
    q: "Is Pouch a bank?",
    a: "No. Pouch is software. Your stocks and dollars sit in an account only your key controls, and Pouch can’t move them without your signature.",
  },
  {
    q: "What does quantum-safe mean?",
    a: "Most wallets use a kind of key that a large enough quantum computer could work out. None exists today. Your Pouch account accepts only post-quantum signatures, made to a NIST standard called ML-DSA-65, so that attack can’t move your money. This covers your account, not the stock issuer or other people’s wallets.",
  },
  {
    q: "What is a tokenized stock?",
    a: "A token that tracks the price of a US stock. It isn’t a share in the company. Pouch uses xStocks on X Layer.",
  },
  {
    q: "Who can use Pouch?",
    a: "People in countries where xStocks are offered. They aren’t available to US persons, or in the UK, Canada, Australia or sanctioned countries.",
  },
  {
    q: "What happens at night and on weekends?",
    a: "On weeknights you can pay from most stocks, once you accept the after-hours price. On weekends and US market holidays stocks can’t be sold, so you pay from dollars. Sending someone the stock itself works at any hour.",
  },
  {
    q: "Does the person I pay need Pouch?",
    a: "No. They get digital dollars in any X Layer wallet, or open your pay link in a browser.",
  },
] as const;
