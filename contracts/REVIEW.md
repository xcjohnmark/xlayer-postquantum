# Account contract review

Plan Phase 1.8, done on 30 December 2026. It covers `contracts/src`: `QuantumAccount`, `QuantumAccountFactory` and
`PQVerifier`, as they are in the commit that adds this file. If the code changes, the review is out of date: the
addresses below change with it.

| | |
|---|---|
| Factory | `0x493730b1b8e65fbba7a241252196f386eb112556` |
| Account code (implementation) | `0xe079e5b219b58bb986cae7f792a824ee71ff0c80` |
| Compiler | Solidity 0.8.39, via-IR, optimizer 200 runs, `prague` |
| Libraries | OpenZeppelin 5.4.0 (no known advisory applies to the parts used) |

**This is a review by the same project that wrote the code, with an AI assistant and a static analyser. It is not an
independent audit.** One is still needed before large amounts (plan 17.7).

**Result.** No way was found to move money without the owner's signature, to take more than was signed, or to run a
payment twice. One small gap in the contract was fixed (F1). Four gaps were found in the wallet and relayer, and
fixed (F2 to F4, and F6). Four limits are accepted and written down (A1 to A4).

## 1. Findings

| ID | Where | What | Weight | State |
|---|---|---|---|---|
| F1 | Contract | `pay`, `sellAndPay` and `convertAndPay` refused to send the payment to the token's own contract, but not the fee. A wrong fee address would have lost the fee (R11) | Low | **Fixed.** `test_theFeeCannotGoToTheTokenItself` failed before the fix and passes now |
| F2 | Wallet, relayer | The rule says the wallet refuses tokens, pools and the factory as recipients. It only refused the user's own address (R11) | Medium | **Fixed.** `wallet.test.ts` "won't pay an address that would swallow the money"; `relay.test.ts` "never sends to a token, a pool or Pouch's own contracts" |
| F3 | Wallet | Anyone may deliver a signed payment. If someone else's delivery lands first, ours fails, and the wallet said "Your money hasn't moved" when it had. Trying again would pay twice (R20) | Medium | **Fixed.** The account's own `paid(paymentId)` decides, and if it can't be read the wallet warns against paying again: `confirm.test.ts` |
| F4 | Wallet | Recovery instructions were signed an hour ahead; the rule is ten minutes (R16) | Low | **Fixed.** `confirm.test.ts` "a key change is signed at most ten minutes ahead" |
| F5 | Docs | `technical.md` §16.1 said the wallet shows the fee address. It shows the fee, not the address | Info | Corrected. The check against a built-in address is still to do (plan 4.8.6) |
| F6 | Relayer, wallet | If the node took a transaction and its answer was lost, the relayer said "No money has moved", which could be false. Someone who believed it could start a new payment and pay twice (R20) | Medium | **Fixed.** Both now say to check Activity first: `relay.test.ts` "never says nothing moved once the payment may have been sent"; `confirm.test.ts` "when an instruction gets no answer" |

## 2. Accepted limits

| ID | Limit | Why it is accepted |
|---|---|---|
| A1 | The contract can't tell that a step in the middle of a route sold too cheaply when the payment is covered by cash already held | Every step carries its own signed minimum. The wallet works it out from the issuer's price, and the relayer checks each one again (`stepsFair`) |
| A2 | A balance shows that money arrived, not who sent it. A dishonest pool holding someone else's undelivered payment to the same account could count it as its own | The loss stops at the signed maximum: `test_knownLimit_aDishonestPoolTakesAtMostTheSignedMaximum`. Uniswap's pools can't do it, and the wallet offers only pools on the reviewed list |
| A3 | Plain xStocks can arrive one smallest unit short (10⁻¹⁸ of a share), because the token itself rounds | Measured for all eight stocks in `tests/live/payments.test.ts`. Wrapped stocks and dollars arrive exactly |
| A4 | Whoever holds the everyday key can spend, change both keys and cancel a recovery. If both keys are stolen, nothing can help | That is what a key is. The recovery key alone can't spend, and its three-day wait gives the owner time to replace it |

Two behaviours worth knowing, neither a fault:

- **A cancel alone doesn't stop a stolen recovery key.** The thief can start again. Replacing the recovery key does stop
  them, including for anything they had already signed: `test_replacingAStolenRecoveryKeyEndsIt`.
- **When a conversion is kept, `Paid` shows the signed minimum.** What really arrived is in `Converted`:
  `test_aKeptConversionReportsTheMinimumInPaid`.

## 3. The hard rules (technical.md §6)

"Contract" means the chain enforces it. "App" means the wallet or relayer does, and the contract can't. **Open** means a
part of the rule isn't built yet and has a place in the plan.

| Rule | Where | What proves it |
|---|---|---|
| R1 Integers only | Contract, app | Solidity has no floats. `npm run lint` fails on `number` amounts; `client.test.ts` refuses floats; the relayer reads the issuer's price as text (`relay.test.ts`, "passes on the issuer's price exactly") |
| R2 Names carry units | App | Read by hand; no test can prove it |
| R3 Decimals are read | App | `tests/live/tokenList.test.ts`: every dollar has 6, every stock 18 |
| R4 Shares only for display | App | `units.test.ts` "raw from shares rounds up"; `wallet.test.ts` "wrapped shares convert by their multiplier" |
| R5 The rate is applied once | App | `units.test.ts` worked check; `wallet.test.ts` "counts shares per wrapped token"; `tests/live/reads.test.ts` prices every stock within 5% of the issuer |
| R6 Never round against the recipient | Contract, app | `test_sellsJustEnoughAndPaysExactly`, `testFuzz_whateverIsSigned`; live, `payments.test.ts`. See A3 for plain xStocks |
| R7 Multiply first, check overflow | Contract, app | Solidity 0.8 checks every sum and the code has no `unchecked`; `SafeCast` for pool amounts; `units.test.ts` guards |
| R8 Value limits | App | **Open** (plan 5.5.4, 17.5). Neither the wallet nor the relayer has a dollar limit yet. The relayer does refuse a conversion step that loses over 3% |
| R9 Tokens by address only | App | `components.test.tsx` "found by address in any case"; `relay.test.ts` unknown tokens and pools |
| R10 Checksums | App | `domain.test.ts` TC3.40 and its property test |
| R11 Never send to a known contract | Contract, app | Zero, the account and the token: `test_badRecipientsAndAmounts`, `test_badInputs`, F1's test. The rest: `domain.test.ts` "R11 no token, pool, factory…" and F2 |
| R12 Chain 196 | Contract, app | `test_aSignatureWorksForOneAccountAndOneChain`; `domain.test.ts` TC3.39 |
| R13 No trade on a bad price | App | `wallet.test.ts` "refuses when the two prices disagree, one is missing…"; `relay.test.ts` "checks every step of a swap". **Open:** Chainlink, the sequencer and pauses (plan 10.1.6) |
| R14 Time is `block.timestamp` | Contract | The only clock in the code; `test_expiry` in three suites |
| R15 Market open needs calendar and freshness | App | `rules.test.ts` 3.5, `domain.test.ts` 3.5. **Open:** the wallet uses only the calendar until the feeds are read (plan 10.1.6) |
| R16 Everything expires | Contract, app | `test_expiry` in three suites, `testFuzz_keyInstructionsAreExact`; F4. **Open:** refreshing a price older than 30 seconds (plan 10.1.8) |
| R17 Only the user's signature moves money | Contract | `testFuzz_noFieldCanBeChanged` for all three instructions, `test_anotherKeyCannotPay`, `test_onlyExactlyOneCountsAsValid`, `test_failsClosedWithoutTheVerifiers`, `testFuzz_keyInstructionsAreExact`; live with real signatures in `quantumAccount.test.ts` |
| R18 What you see is what you sign | App | One object is shown and signed (`OrderFlow.tsx`); `convert.test.ts` "shows every source before signing" |
| R19 No approval left behind | Contract | `test_aBadWrapperGetsOneExactApprovalAndKeepsNoClaim`; `testFuzz_whateverIsSigned` checks after every run |
| R20 Exactly once | Contract, app | `test_aPaymentRunsOnce`, `test_aPaymentIdIsPaidOnceEvenIfSignedAgain`, `test_aSaleRunsOnceAndSharesPaymentIdsWithPay`, `test_runsOnceAndSharesPaymentIds`; F3, F6. **Open** (plan 10.1.7): remembering a payment when the app is closed halfway, and checking an earlier one that failed or got no answer before signing a new one. Until it expires, at most ten minutes later, anyone can still deliver it |
| R21 Simulate, then enforce | Contract, app | `relay.test.ts` "never submits a payment the contract would refuse"; `testFuzz_tooLittleGasChangesNothing`: whatever gas the deliverer picks, everything happens or nothing does |
| R22 Only the account's word counts | App | `confirm.test.ts` "was it paid?": its own `Paid` event, or its own `paid(paymentId)`; another contract's event doesn't count |
| R23 No hot key can touch user money | Contract | The contracts have no owner, admin, pause or upgrade path; the relayer only delivers |
| R24 Keys stay on the server | App | `build.test.ts` "bundle scan (R24)", and the scan in every web build |
| R25 No personal data leaves | App | Read by hand: the issuer's API is asked by ticker only |

## 4. The threat table (technical.md §16.1), contract rows

| Threat | What proves the answer |
|---|---|
| Quantum computer breaks elliptic curves | No ECDSA check exists in the code. Live: payments signed with ML-DSA-65 and a recovery signed with SLH-DSA are accepted by X Layer's own verifiers |
| One scheme turns out weak | `test_setKeys`, `test_recoveryTakesEffectAfterTheDelay`, `test_replacingAStolenRecoveryKeyEndsIt` |
| Bug in the account contract | This review; 67 contract tests; the live tests; ten safeguards removed one at a time in this review and 15 before it, each removal caught by a test |
| Verifier missing or changed | `test_failsClosedWithoutTheVerifiers`, `test_onlyExactlyOneCountsAsValid`, `test_wrongLengthSignatureIsRefused` |
| Dishonest relayer | `testFuzz_noFieldCanBeChanged` for all three instructions, `testFuzz_tooLittleGasChangesNothing` |
| Dishonest pool, price manipulation, sandwich | `test_aWorsePriceThanSignedSellsNothing`, `test_aPoolCannotCollectTwice`, `test_aPoolThatPaysShortIsRefusedEvenIfTheAccountHasCash`, `test_nobodyElseCanCallTheCallback`, `test_dishonestPoolsAreRefused`, `test_eachLimitHolds`, all of `Reentry.t.sol`; A2 |
| Stolen recovery code | `test_recoveryTakesEffectAfterTheDelay`, `test_theOwnerCanCancelARecovery`, `test_settingKeysCancelsARecovery`, `test_replacingAStolenRecoveryKeyEndsIt` |
| Tokens that misbehave | `test_onlyTokensThatReallyPayCount`, `test_aFailedTransferUndoesEverything` |

## 5. Slither 0.11.6

Run on `contracts/src` with 102 detectors, before and after F1: 25 results both times. None is a fault.

| Result | Count | Answer |
|---|---|---|
| `reentrancy-balance` (high) | 6 | It warns that a balance read before a call may be out of date after it. That difference is exactly what is being measured. No second instruction can run in between: every signed function takes the same lock (`Reentry.t.sol`). What is left is A2 |
| `arbitrary-send-eth` (high) | 1 | `_send` pays OKB to the address the owner signed. That is its job |
| `unused-return` (medium) | 5 | Four are on purpose: what a pool or wrapper *says* it did isn't trusted, balances are compared instead. The fifth is the clone's address, which the factory has already computed |
| `incorrect-equality` (medium) | 1 | `amountIn == 0 \|\| amountOut == 0` refuses empty steps. Nobody can turn a signed step into zero |
| `calls-loop` (low) | 4 | A failing step must undo the whole instruction. The owner signs the steps, so nobody else can add one |
| `timestamp` (low) | 4 | Deadlines and the three-day wait. A few seconds either way change nothing |
| `reentrancy-benign` (low) | 1 | Clearing the trade's temporary memory after the swap |
| `reentrancy-events` (low) | 1 | `AccountCreated` after `initialize`, which calls nothing |
| `low-level-calls` (info) | 2 | The verifier call, which must accept only an exact answer, and sending OKB |

To repeat it: `pip install slither-analyzer==0.11.6` in its own environment, then in `contracts/`
`slither . --filter-paths "lib|test|script"`.

## 6. Compiler

Solidity's list names three known bugs in 0.8.39. None affects this code.

| Bug | Why not |
|---|---|
| `NestedSubassemblyOffsetTruncation` | Needs `type(C).runtimeCode`, which isn't used |
| `ABIDecodeStaticArrayMemoryAliasing` | Needs the old code generator; this is built via-IR |
| `UnusedStoreEliminatorStaleOverlap` | Could wrongly drop a write to memory or storage. Both contracts were built with and without that optimizer step and compared: it removes two writes, both a zero that the next line overwrites. No storage write changes |

The local run of `Deploy.s.sol` gives the same factory and implementation addresses as `npm run abi:export`. The standard
CREATE2 deployer it needs is on X Layer mainnet with the expected code, and nothing has been deployed yet.
