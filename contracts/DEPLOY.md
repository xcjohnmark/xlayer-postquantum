# Deploying the account contract

One transaction puts the factory and the accounts' shared code on X Layer. It has no owner and no settings, so who sends
it doesn't matter, and nobody can change it afterwards. **Accounts can't be upgraded**: a change after this means a new
address and moving everyone's money.

**Done:** it is on X Layer mainnet, in block 80139249. The steps below are kept so that anyone can check or repeat them.

| | |
|---|---|
| Version | the git tag `account-v1` |
| Factory | `0x493730b1b8e65fbba7a241252196f386eb112556` |
| Accounts' code | `0xe079e5b219b58bb986cae7f792a824ee71ff0c80` |
| Cost | about 2.6 million gas: about 0.00005 OKB at 0.02 gwei. The tool asks for room up to 0.00015 |

## Before

1. The review ([REVIEW.md](REVIEW.md)) covers exactly this code. This prints nothing:

   ```powershell
   git diff account-v1 -- contracts/src contracts/foundry.toml contracts/lib packages/shared/src/abi
   ```

2. `npm run test:contracts` and `npm run test:live` pass.
3. The relayer's wallet, which also deploys, is in Foundry's keystore as `pouch-relayer` and holds at least 0.001 OKB on X Layer.
4. A rehearsal that sends nothing prints the two addresses above. Run it in `contracts`:

   ```powershell
   & "$HOME\.foundry\bin\forge.exe" script script/Deploy.s.sol --rpc-url xlayer --account pouch-relayer
   ```

## Deploy (the owner runs this)

```powershell
& "$HOME\.foundry\bin\forge.exe" script script/Deploy.s.sol --rpc-url xlayer --account pouch-relayer --broadcast
```

## After

1. `forge build` in `contracts`, then `node scripts/checks/deployed.mjs` at the root. Every line must say `ok`.
2. Publish the source on OKLink for both addresses: Solidity 0.8.39, via-IR, optimizer 200 runs, EVM `prague`, no metadata hash.
3. `npm run test:live` again. These tests build their own copy of the contract, so they show that X Layer still accepts this
   code. Step 1 is what checks the deployed one.
4. Write the transaction into the README and technical.md Appendix A.5.
5. Put the transaction's block number in `INDEX_FROM` in `apps/api/wrangler.toml`, so the server copies every account from the start.

## If something goes wrong

- **The transaction failed or ran out of gas:** nothing was deployed and no money is at risk. Top up and run it again.
- **It says the contract is already there:** the code decides the address, so someone else deployed the same code. That
  is just as good. Go to "After".
- **It printed another address:** stop. The build differs from the review: check the Foundry version (1.10.1), the
  submodules, and the diff above.
- **A fault is found later:** technical.md §18.5 says what to do.
