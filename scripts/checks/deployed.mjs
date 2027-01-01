// Checks the deployed factory against this repository. Run `forge build` in contracts/ first. Sends nothing.
//   node scripts/checks/deployed.mjs            (XLAYER_RPC_URL picks another node)
// The factory's address is fixed by its code: the standard CREATE2 deployer puts different code at a different
// address. So the right address with code at it is the code in this repository.
import { readFileSync } from "node:fs";
import { concatHex, createPublicClient, encodeAbiParameters, getContractAddress, http, keccak256, parseAbi } from "viem";

const root = new URL("../..", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const factoryBuild = JSON.parse(read("contracts/out/QuantumAccountFactory.sol/QuantumAccountFactory.json"));
const shared = read("packages/shared/src/abi/quantumAccount.ts");
const named = (name) => new RegExp(`${name} = "(0x[0-9a-f]{40})"`).exec(shared)?.[1];

const deployer = "0x4e59b44847b379578588920cA78FbF26c0B4956C";
const salt = `0x${"00".repeat(32)}`;
const factory = getContractAddress({ opcode: "CREATE2", from: deployer, salt, bytecode: factoryBuild.bytecode.object });
const implementation = getContractAddress({ from: factory, nonce: 1n });
const client = createPublicClient({ transport: http(process.env.XLAYER_RPC_URL ?? "https://rpc.xlayer.tech", { retryCount: 6 }) });
const abi = parseAbi([
  "function implementation() view returns (address)",
  "function accountAddress(bytes32 signerHash, bytes32 recoveryHash) view returns (address)",
]);

let failed = false;
const check = (what, ok) => {
  failed ||= !ok;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const same = (a, b) => a?.toLowerCase() === b?.toLowerCase();

check("this build gives the addresses the app uses", same(factory, named("FACTORY_ADDRESS")) && same(implementation, named("IMPLEMENTATION_ADDRESS")));
check("the node is X Layer mainnet (196)", (await client.getChainId()) === 196);
const live = !!(await client.getCode({ address: factory }));
check(`the factory is deployed at ${factory}`, live);
if (live) {
  check(`the accounts' code is deployed at ${implementation}`, !!(await client.getCode({ address: implementation })));
  check("the factory uses that code", same(await client.readContract({ address: factory, abi, functionName: "implementation" }), implementation));
  // The address an account gets is worked out the same way by the app and by the contract.
  const keys = [keccak256("0x01"), keccak256("0x02")];
  const proxy = concatHex(["0x3d602d80600a3d3981f3363d3d373d3d3d363d73", implementation, "0x5af43d82803e903d91602b57fd5bf3"]);
  const accountSalt = keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "bytes32" }], keys));
  const expected = getContractAddress({ opcode: "CREATE2", from: factory, salt: accountSalt, bytecode: proxy });
  check("accounts get the address the app shows", same(await client.readContract({ address: factory, abi, functionName: "accountAddress", args: keys }), expected));
}
process.exitCode = failed ? 1 : 0;
