// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Script, console} from "forge-std/Script.sol";
import {QuantumAccountFactory} from "../src/QuantumAccountFactory.sol";

/// @notice Deploys the factory at its fixed address (see scripts/export-abi.mjs). It has no owner, so who runs this
///         does not matter. Run it with your own wallet:
///         forge script script/Deploy.s.sol --rpc-url xlayer --account <your keystore name> --broadcast
contract Deploy is Script {
    function run() external {
        vm.startBroadcast();
        QuantumAccountFactory factory = new QuantumAccountFactory{salt: bytes32(0)}();
        vm.stopBroadcast();
        console.log("factory", address(factory));
        console.log("implementation", factory.implementation());
    }
}
