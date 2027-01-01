import {
  decodeFunctionData,
  encodeAbiParameters,
  encodeFunctionResult,
  type Hex,
  multicall3Abi,
  toFunctionSelector,
} from "viem";

const is = (signature: string) => toFunctionSelector(signature);
const word = (n: bigint | boolean) => encodeAbiParameters([{ type: "uint256" }], [BigInt(n)]);

/** Answers the relayer's own checks. `paused` and `listed` say yes to every question of that kind. */
export function answerChecks(data: Hex, o: { paused?: boolean; listed?: boolean } = {}): Hex {
  const { args } = decodeFunctionData({ abi: multicall3Abi, data });
  const answer = (call: Hex): Hex => {
    const selector = call.slice(0, 10);
    if (selector === is("function isPaused()")) return word(!!o.paused);
    if (selector === is("function isSanctioned(address)")) return word(!!o.listed);
    if (selector === is("function sanctionsList()")) return word(0xccn);
    if (selector === is("function getCurrentBlockTimestamp()")) return word(1_000_000n);
    return `0x${[1n, 0n, 0n, 0n, 1n].map((n) => word(n).slice(2)).join("")}`;
  };
  const calls = args?.[0] as readonly { callData: Hex }[];
  const result = calls.map((c) => ({ success: true, returnData: answer(c.callData) }));
  return encodeFunctionResult({ abi: multicall3Abi, functionName: "aggregate3", result });
}
