/**
 * Post-quantum keys, account addresses and signing for QuantumAccount, on OKX's X Layer SDK (`xlayer-pqc`).
 * The digests and addresses here must match the contracts byte for byte; tests/live checks them on X Layer itself.
 */

import {
  concatHex,
  encodeAbiParameters,
  getContractAddress,
  type Hex,
  hashTypedData,
  keccak256,
  toBytes,
  toHex,
} from "viem";
import * as mlDsa from "xlayer-pqc/ml-dsa";
import * as slhDsa from "xlayer-pqc/slh-dsa";
import { type Address, PQ_VERIFIERS, XLAYER_CHAIN_ID } from "./addresses";

export interface PqKey {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
}

/** The everyday key (ML-DSA-65) from 32 secret bytes. */
export const signerFromSeed = (seed32: Uint8Array): PqKey => mlDsa.keygenFromSeed(seed32);
/** The recovery key (SLH-DSA-SHA2-128s) from 48 secret bytes. */
export const recoveryFromSeed = (seed48: Uint8Array): PqKey => slhDsa.keygenFromSeed(seed48);

/** The code every account has: a minimal proxy to the one implementation. Anything else isn't a Pouch account. */
export const accountCode = (implementation: Address): Hex =>
  concatHex(["0x363d3d373d3d3d363d73", implementation, "0x5af43d82803e903d91602b57fd5bf3"]);

/** What the account stores in place of a public key. */
export const keyHash = (publicKey: Uint8Array): Hex => keccak256(publicKey);

/** The account's address for these keys. It is fixed before the account exists, so it can already be paid. */
export function accountAddress(factory: Address, implementation: Address, signerHash: Hex, recoveryHash: Hex): Address {
  const bytecode = concatHex(["0x3d602d80600a3d3981f3", accountCode(implementation)]);
  const salt = keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "bytes32" }], [signerHash, recoveryHash]));
  return getContractAddress({ opcode: "CREATE2", from: factory, salt, bytecode });
}

const types = {
  Payment: [
    { name: "token", type: "address" },
    { name: "to", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "fee", type: "uint256" },
    { name: "feeTo", type: "address" },
    { name: "paymentId", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  Sale: [
    { name: "stock", type: "address" },
    { name: "maxSold", type: "uint256" },
    { name: "pool", type: "address" },
    { name: "cash", type: "address" },
    { name: "to", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "fee", type: "uint256" },
    { name: "feeTo", type: "address" },
    { name: "paymentId", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  Step: [
    { name: "action", type: "uint8" },
    { name: "pool", type: "address" },
    { name: "tokenIn", type: "address" },
    { name: "tokenOut", type: "address" },
    { name: "amountIn", type: "uint256" },
    { name: "amountOut", type: "uint256" },
  ],
  Conversion: [
    { name: "steps", type: "Step[]" },
    { name: "token", type: "address" },
    { name: "to", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "feeToken", type: "address" },
    { name: "fee", type: "uint256" },
    { name: "feeTo", type: "address" },
    { name: "paymentId", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  SetKeys: [
    { name: "signerHash", type: "bytes32" },
    { name: "recoveryHash", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  CancelRecovery: [
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  StartRecovery: [
    { name: "newSignerHash", type: "bytes32" },
    { name: "recoveryNonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export interface Payment {
  /** The zero address means OKB. */
  token: Address;
  to: Address;
  amount: bigint;
  fee: bigint;
  feeTo: Address;
  paymentId: Hex;
  nonce: bigint;
  deadline: bigint;
}

/** Sells just enough stock to pay an exact amount of cash. */
export interface Sale {
  stock: Address;
  /** The most stock that may leave. Work it out from a reference price, never from the pool's own quote. */
  maxSold: bigint;
  pool: Address;
  cash: Address;
  /** The account itself means "sell and keep the cash". */
  to: Address;
  /** Exactly what `to` gets, in `cash`. */
  amount: bigint;
  /** On top of `amount`, also in `cash`. */
  fee: bigint;
  feeTo: Address;
  paymentId: Hex;
  nonce: bigint;
  deadline: bigint;
}

/** What one step of a conversion does, as the contract numbers them. */
export const STEP = {
  /** Sell exactly `amountIn` in `pool`, for at least `amountOut`. */
  sell: 0,
  /** Buy exactly `amountOut` in `pool`, for at most `amountIn`. */
  buy: 1,
  /** Turn exactly `amountIn` of a plain xStock into `tokenOut`, its wrapped form. */
  wrap: 2,
  /** Turn exactly `amountIn` of `tokenIn`, a wrapped xStock, into its plain form. */
  unwrap: 3,
} as const;

export interface Step {
  action: (typeof STEP)[keyof typeof STEP];
  /** The pool to trade in. Zero when wrapping or unwrapping. */
  pool: Address;
  tokenIn: Address;
  tokenOut: Address;
  /** Zero means everything this instruction has raised in `tokenIn` so far, less the fee if it is in that token. */
  amountIn: bigint;
  /** Always a real minimum from a reference price, on every step: the contract can't tell a bad price from a good one. */
  amountOut: bigint;
}

/** Wraps, unwraps and trades in order, then makes one payment: swaps, several sources, and spending plain xStocks. */
export interface Conversion {
  steps: readonly Step[];
  /** What `to` receives. */
  token: Address;
  /** The account itself means "keep it". */
  to: Address;
  /** Exactly what `to` gets. When the account keeps it: the least it must gain, after the fee. */
  amount: bigint;
  /** `token`, or for a swap the dollar in the middle. */
  feeToken: Address;
  /** Paid once for the whole instruction. */
  fee: bigint;
  feeTo: Address;
  paymentId: Hex;
  nonce: bigint;
  deadline: bigint;
}

const domain = (account: Address, chainId: number) =>
  ({ name: "QuantumAccount", version: "1", chainId, verifyingContract: account }) as const;

export const hashPayment = (account: Address, message: Payment, chainId: number = XLAYER_CHAIN_ID): Hex =>
  hashTypedData({ domain: domain(account, chainId), types, primaryType: "Payment", message });

export const hashSale = (account: Address, message: Sale, chainId: number = XLAYER_CHAIN_ID): Hex =>
  hashTypedData({ domain: domain(account, chainId), types, primaryType: "Sale", message });

export const hashConversion = (account: Address, message: Conversion, chainId: number = XLAYER_CHAIN_ID): Hex =>
  hashTypedData({ domain: domain(account, chainId), types, primaryType: "Conversion", message });

export const hashSetKeys = (
  account: Address,
  message: { signerHash: Hex; recoveryHash: Hex; nonce: bigint; deadline: bigint },
  chainId: number = XLAYER_CHAIN_ID,
): Hex => hashTypedData({ domain: domain(account, chainId), types, primaryType: "SetKeys", message });

export const hashCancelRecovery = (
  account: Address,
  message: { nonce: bigint; deadline: bigint },
  chainId: number = XLAYER_CHAIN_ID,
): Hex => hashTypedData({ domain: domain(account, chainId), types, primaryType: "CancelRecovery", message });

export const hashStartRecovery = (
  account: Address,
  message: { newSignerHash: Hex; recoveryNonce: bigint; deadline: bigint },
  chainId: number = XLAYER_CHAIN_ID,
): Hex => hashTypedData({ domain: domain(account, chainId), types, primaryType: "StartRecovery", message });

/** Signs a digest with the everyday key. */
export const signDigest = (key: PqKey, digest: Hex): Hex => toHex(mlDsa.sign(key.secretKey, toBytes(digest)));
/** Whether a digest was signed with this everyday key, worked out on this device. False for anything malformed. */
export function verifyDigest(publicKey: Hex, digest: Hex, signature: Hex): boolean {
  try {
    return mlDsa.verify(toBytes(publicKey), toBytes(digest), toBytes(signature));
  } catch {
    return false;
  }
}
/** The same question put to X Layer's own verifier. Send it as a call; `verifierSaysYes` reads the answer. */
export function verifierCall(publicKey: Hex, digest: Hex, signature: Hex): { to: Address; data: Hex } {
  const input = mlDsa.encodeVerifyInput(toBytes(publicKey), toBytes(signature), toBytes(digest));
  return { to: PQ_VERIFIERS.mlDsa65, data: toHex(input) };
}
export function verifierSaysYes(answer: Hex | undefined): boolean {
  try {
    return !!answer && mlDsa.decodeOutput(answer);
  } catch {
    return false;
  }
}
/** Signs a digest with the recovery key. Takes a few seconds. */
export const signRecoveryDigest = (key: PqKey, digest: Hex): Hex => toHex(slhDsa.sign(key.secretKey, toBytes(digest)));
