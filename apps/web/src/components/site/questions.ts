/** The questions people ask first (brand.md §10.4). The app's own Help has the rest. */
export const QUESTIONS = [
  {
    q: "Is Pouch a bank?",
    a: "No. Pouch is software. Your stocks and dollars sit in an account only your key controls, and Pouch can’t move them without your signature.",
  },
  {
    q: "What does quantum-safe mean?",
    a: "A large enough quantum computer could work out the private key behind most wallets. None exists today. Your Pouch account only accepts post-quantum signatures (ML-DSA-65, a NIST standard), so that attack can’t move your money. It protects your account, not everything around it, such as the stock issuer or other people’s wallets.",
  },
  {
    q: "What is a tokenized stock?",
    a: "A token that tracks a US stock. Pouch uses xStocks on X Layer. The price follows the stock, but it isn’t a share in the company.",
  },
  {
    q: "Who can use Pouch?",
    a: "People in countries where xStocks are offered. They aren’t available to US persons, or in the UK, Canada, Australia or sanctioned countries.",
  },
  {
    q: "What happens at night and at weekends?",
    a: "On weeknights you can still pay from most stocks: you tick to accept that the US market is shut, and Pouch refuses if the trading price is more than 2% from the issuer’s. On weekends and US market holidays stocks can’t be sold yet, so you pay from your dollars.",
  },
  {
    q: "Does the person I pay need Pouch?",
    a: "No. They get digital dollars in any X Layer wallet, or open your pay link in a browser.",
  },
] as const;
