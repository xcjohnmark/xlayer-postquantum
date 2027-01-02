# Security

Only you can move money out of your Pouch account. Every payment needs a signature from a key that is made on your device and never leaves it unlocked.

## What quantum-safe means

Most wallets use a kind of key that a large enough quantum computer could work out. None exists today. But people keep savings for years, so Pouch uses a newer kind of key from the start.

Your account accepts only post-quantum signatures. It uses ML-DSA-65, a standard published by NIST, the US standards institute. X Layer checks each signature itself.

This protects one thing: who can move money out of your account. It doesn't cover X Layer, the stocks, their issuer or other people's wallets.

## Your passkey

Your face, fingerprint or device PIN unlocks the key for each payment. The key stays encrypted on your device the rest of the time.

If your passkey syncs through Apple, Google or a password manager, it opens your account on your other devices too. A password doesn't sync. It works only in the browser where you made it.

## What Pouch can and can't do

Pouch delivers the payments you sign, and pays the network fee for them.

It can't:

- move money out of your account, or freeze it;
- change the amount, the fee or who gets paid after you sign;
- see or reset your passkey, password or recovery code.

If Pouch stopped working, a signed payment could still be delivered by anyone.

## What you should know

- Accounts can't be changed after they are made. That means nobody can alter the rules of yours, and that a mistake in them couldn't be repaired.
- The contract is public, and it is tested against X Layer's own signature checks. It hasn't had an outside audit yet. That is one reason a payment can be at most $250.
- Everything on X Layer is public. Anyone who knows your address can see what it holds and what it pays.

## Stay safe

- Open Pouch only at usepouch.xyz. A passkey won't work on a copy of the site.
- Never share your recovery code. Pouch will never ask for it, or ask you to send money to fix a problem.
- Found a weakness? [Open an issue](https://github.com/xcjohnmark/xlayer-postquantum/issues) that says so and leaves out the details, so they can be shared in private.
