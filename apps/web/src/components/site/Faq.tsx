const ITEMS = [
  {
    q: "Is Pouch a bank?",
    a: "No. Pouch is non-custodial software. Your stocks and dollars sit in an account only your key controls, and Pouch can’t move them without your signature.",
  },
  {
    q: "What does quantum-safe mean?",
    a: "A large enough quantum computer could work out the private key behind most wallets. None exists today. Your Pouch account only accepts post-quantum signatures, so that attack can’t move your money. It protects your account, not everything around it, such as the stock issuer or other people’s wallets.",
  },
  {
    q: "What is a tokenized stock?",
    a: "A token that tracks a US stock. Pouch uses xStocks on X Layer, issued by Backed Assets (JE) Limited. Its price follows the stock. It isn’t a share in the company, and Pouch always says “tracks AAPL”, never “Apple shares”.",
  },
  {
    q: "Who can use Pouch?",
    a: "People in countries where xStocks are offered. They aren’t available to US persons, or in the UK, Canada, Australia or sanctioned countries.",
  },
  {
    q: "What does it cost?",
    a: "0.5% of what you pay, send, buy, sell or swap, shown before you confirm. Pouch pays the network fee, and receiving money is free.",
  },
  {
    q: "What happens at night and at weekends?",
    a: "On weeknights you can still pay from most stocks: you tick to accept that the US market is shut, and Pouch refuses if the trading price is more than 2% from the issuer’s. On weekends and US market holidays stocks can’t be sold yet, so you pay from your dollars.",
  },
  {
    q: "Does the person I pay need Pouch?",
    a: "No. They get digital dollars in any X Layer wallet, or open your pay link in a browser.",
  },
];

/** One answer open at a time, by the browser (`<details name>`): keyboard and screen readers work without script. */
export function Faq() {
  return (
    <div className="qa-list" data-reveal="">
      {ITEMS.map((item, i) => (
        <details key={item.q} className="qa" name="faq" open={i === 0}>
          <summary>
            <span className="qn" aria-hidden="true">
              0{i + 1}
            </span>
            <h3>{item.q}</h3>
            <span className="qi" aria-hidden="true" />
          </summary>
          <p>{item.a}</p>
        </details>
      ))}
    </div>
  );
}
