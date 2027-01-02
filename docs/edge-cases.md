# Edge cases and their tests

Every row of [product.md](product.md) §5.5, §10.5.3 and §10.6, and the test that proves it. "Not built" names the step in
[plan.md](plan.md) that will. The app's words may differ from the examples in product.md, but must say the same thing.

`apps/web/test-node/edge-cases.test.ts` fails when a row is missing here, or when a test named here no longer exists.

## §5.5 Error and edge states

| Row | Proved by | Not built |
|---|---|---|
| Price gap too wide after hours | `refuses when the two prices disagree, one is missing, or there isn't enough stock` · `trades nothing on a weekend or a holiday, and stocks without a feed only while the market is open (T1)` | Selling with consent while the market is closed (11.4.2) |
| Pool too thin | `sells only a listed stock in its own pool, and says when the price moved` · `test_aWorsePriceThanSignedSellsNothing` | Saying the largest amount beforehand (5.3.1) |
| Stock paused | `a pause of either form of a stock that is used, and only of that stock` · `says why in words when a stock is paused or someone is on the issuer's list, and sends nothing` | |
| Recipient can't receive this stock | `either side being on the issuer's list, for dollars too` | |
| Unknown token received | `shows real money received, once, and never fake tokens or empty transfers` · `shows money from outside, but never an unlisted token` | The Hidden tokens page (9.6.2) |
| Pasted address looks like a past one | `TC10.7 warns about an address that imitates someone saved or paid before, and not about the real one` | |
| Quote expired | `never submits a payment the contract would refuse, and says why` · `test_expiry` | |
| Network issue or sequencer down | `sends nothing and says so when "${broken}" fails: %s` · `an outage, and the hour after it, but only for trades` | |
| Excluded location detected | `doesn't trade for people where xStocks aren't offered, but still lets them move money` | |
| Not enough to spend | `property: the maximum plus its fee fits the balance, and one more unit doesn't` · `leaves out a stock whose two prices disagree, and says so when the rest isn't enough` | |
| Amount too small | `sells for a dollar or more, and pays a cent or more` · `refuses less than a dollar, a stock with no price, and a pool well above the issuer` | |
| No internet | `TC10.5 sends nothing while the device is offline, and says so` · `TC8.8 offline navigations get the offline page; nothing else is answered from cache` | |
| Payment still pending | `never pays twice for one wish, whatever is lost, late or read from a node that is behind` | |
| We can't tell whether it was sent | `never says a payment failed when its answer is lost: ${name}` · `never says nothing moved once the payment may have been sent (R20)` | |
| Request expired, cancelled or already paid | `TC12.3 stops before signing if it was paid, cancelled or has expired` | |
| Request signature doesn't match | `shows it only after checking it on this device` · `TC12.1 is refused if anything in it was changed` | |
| Pouch can't deliver payments right now | `isn't open until it has a fee address and a key, and limits callers` · `frees the number when X Layer refuses, and says plainly that nothing was sent` | |
| Quote changed on refresh | `TC3.36 refresh: a 0.6% move is flagged, 0.4% is not` (the rule only) | Refreshing in the sheet (10.1.8). Until then the signed limits hold for 10 minutes and no more |

## §10.5.3 Receiving and wrong tokens

| Row | Proved by | Not built |
|---|---|---|
| Spam or unknown token arrives | `shows real money received, once, and never fake tokens or empty transfers` | |
| Fake xStock | `says which company a token tracks, found by address in any case (R9)` · `shows real money received, once, and never fake tokens or empty transfers` | Its label on the Hidden tokens page (9.6.2) |
| Real but unsupported asset arrives | | Other assets and Send out (9.6.2, 10.2.6). The contract can already pay any token: `test_paysOkb` |
| Address poisoning | `TC10.7 warns about an address that imitates someone saved or paid before, and not about the real one` · `shows real money received, once, and never fake tokens or empty transfers` | |
| Right token, wrong network | `says beside the address that only X Layer works` · `TC12.4 refuses other networks, sites, tokens and contracts` | |
| Sending to the token's own address | `R11 no token, pool, factory or empty address can be paid, however it is written` · `never sends to a token, a pool or Pouch's own contracts, whichever way it is paid` | |
| Recipient blocked by the issuer | `either side being on the issuer's list, for dollars too` | |
| Sending an xStock to an address that can't use it | `property: the exact amount arrives, no holding gives more than was signed, and the relayer agrees` (Pay always delivers dollars; only Send moves a stock) | |
| Mistyped but valid address | `TC3.40 a mixed-case address with a wrong checksum is rejected` · `asks above a fifth of what is held, and above $250 for someone never paid` | |

## §10.6 Other ways to lose funds

| Row | Proved by | Not built |
|---|---|---|
| Double payment | `test_aPaymentRunsOnce` · `never pays twice for one wish, whatever is lost, late or read from a node that is behind` | |
| Two people pay one single-use request | `TC12.3 stops before signing if it was paid, cancelled or has expired` | Telling the recipient about the second one (6.2.2) |
| A dishonest pool | `test_dishonestPoolsAreRefused` · `test_knownLimit_aDishonestPoolTakesAtMostTheSignedMaximum` | |
| A mistake in the contract | `allows exactly $250 and nothing above it` (limits what one payment can lose) | An outside audit |
| Decimal errors | `values both forms of a stock, rounding up` · `%s has 6 decimals (R3)` | |
| Price feed mapped to the wrong stock | `%s: tokens, pool and feed match` · `refuses when the two prices disagree, one is missing, or there isn't enough stock` | |
| The screen and the signature don't match | `gives the payment the request's own ID, and refuses to sign anything else` · `shows what is spent, the least that arrives, the fee and the cash left, from what gets signed` | |
| Phishing signatures | `opens from a scanned code, and only from Pouch's own site` · `signs something no account would accept as an instruction to pay` | |
| Changed request links or stored requests | `can't be swapped by the server for a thief's own, properly signed request` | |
| The relayer refuses to deliver | `test_anyoneCanSubmitASignedPayment` · `test_expiry` | |
| Lost device, passkey not synced, or forgotten password | `test_recoveryTakesEffectAfterTheDelay` · `accepts only the code that belongs to the account, whether or not it is onchain yet` | |
| Recovery code lost as well | `the practice check accepts the right code, refuses another and waits for a whole one` · `warns a password account that the browser holds its only key` | |
| Recovery code stolen | `test_theOwnerCanCancelARecovery` · `test_replacingAStolenRecoveryKeyEndsIt` · `TC7.8 tells every device of the account that a recovery started, once` | |
| Clipboard-hijacking malware | `shows a checksummed address with its first and last four marked (R10)` | |
| Unlocked phone in someone else's hands | `a password account unlocks to the same key, signs, and refuses a wrong password` | Daily limits |
| A business trusts an unconfirmed payment | `TC15.3 is paid only by X Layer's own record, and then tells the business once` · `accepts only messages Pouch signed` | Waiting for Ethereum above $1,000. No payment can be above $250 today |
| Recipient is a contract that can't move tokens | `warns about a contract, but not about a Pouch account or a person's upgraded wallet` | |
| Corporate actions | `a pause of either form of a stock that is used, and only of that stock` | Notices before they happen |
| Multiplier change between quote and execution | `a multiplier change, from 15 minutes before to 15 minutes after, but only for trades` | |
| Issuer pause or sanctions block | `says why in words when a stock is paused or someone is on the issuer's list, and sends nothing` · `says what a stock token is and that there has been no outside audit` | |
| A dollar loses its peg | `a dollar that isn't worth one, or whose price is old, but only when something is exchanged into it` | A notice on Home |
| Wrong token list | `%s: tokens, pool and feed match` · `goes without a price only when the issuer gives none and US markets are closed` | |
| Shares vs dollars confusion | `3.1.4 switching units clears the amount; decimals are limited per unit` · `asks above a fifth of what is held, and above $250 for someone never paid` | |
| Scams | `asks above a fifth of what is held, and above $250 for someone never paid` | |
