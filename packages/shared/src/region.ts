/**
 * Where xStocks aren't offered (decision L4, product.md §10.4): the US and its territories, the UK, Canada, Australia
 * and countries under broad sanctions. People there can't buy, sell or convert stocks. They can still move what they
 * hold and recover an account, so nobody's money is ever locked in.
 */
export const RESTRICTED_COUNTRIES: ReadonlySet<string> = new Set(
  "US AS GU MP PR UM VI GB CA AU CU IR KP SY".split(" "),
);

export const NOT_OFFERED =
  "Tokenized stocks aren't offered in your country, so they can't be bought, sold or converted here.";
