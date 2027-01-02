/**
 * "Only you can move your money", as facts anyone can check (brand.md §10.4). Each is true today, before the contract is
 * live, so each leads to the public code and not to an address. Tests check that every file is there.
 */
const CODE = "https://github.com/xcjohnmark/xlayer-postquantum/blob/main/";

export const CHECKS = [
  {
    title: "We can’t move it",
    text: "Your account has no admin. Only your signature moves money out.",
    href: `${CODE}contracts/src/QuantumAccount.sol`,
    label: "Read the contract",
  },
  {
    title: "Nobody can change it",
    text: "Once your account is made, its rules stay as they are.",
    href: `${CODE}contracts/src/QuantumAccountFactory.sol`,
    label: "See how it’s made",
  },
  {
    title: "It doesn’t need us",
    text: "Anyone can deliver a payment you signed. It doesn’t have to be Pouch.",
    href: `${CODE}contracts/test/QuantumAccount.t.sol`,
    label: "See the test",
  },
  {
    title: "Your key stays yours",
    text: "It’s made on your device and never leaves it unlocked.",
    href: `${CODE}apps/web/src/lib/vault.ts`,
    label: "See how it’s kept",
  },
] as const;
