// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {QuantumAccount} from "./QuantumAccount.sol";

/// @title QuantumAccountFactory
/// @notice Creates accounts at addresses fixed by their keys, so an account can be paid before it exists onchain.
contract QuantumAccountFactory {
    address public immutable implementation;

    event AccountCreated(address indexed account, bytes32 signerHash, bytes32 recoveryHash);

    constructor() {
        implementation = address(new QuantumAccount());
    }

    /// @notice Creates the account for these keys, or returns it if it already exists. Anyone may call it.
    function createAccount(bytes32 signerHash, bytes32 recoveryHash) public returns (address account) {
        account = accountAddress(signerHash, recoveryHash);
        if (account.code.length != 0) return account;
        Clones.cloneDeterministic(implementation, _salt(signerHash, recoveryHash));
        QuantumAccount(payable(account)).initialize(signerHash, recoveryHash);
        emit AccountCreated(account, signerHash, recoveryHash);
    }

    /// @notice Creates the account if needed and makes its first payment in one transaction.
    function createAndPay(
        bytes32 signerHash,
        bytes32 recoveryHash,
        QuantumAccount.Payment calldata p,
        bytes calldata publicKey,
        bytes calldata signature
    ) external returns (address account) {
        account = createAccount(signerHash, recoveryHash);
        QuantumAccount(payable(account)).pay(p, publicKey, signature);
    }

    /// @notice Creates the account if needed and makes its first payment by selling stock, in one transaction.
    function createAndSell(
        bytes32 signerHash,
        bytes32 recoveryHash,
        QuantumAccount.Sale calldata s,
        bytes calldata publicKey,
        bytes calldata signature
    ) external returns (address account) {
        account = createAccount(signerHash, recoveryHash);
        QuantumAccount(payable(account)).sellAndPay(s, publicKey, signature);
    }

    /// @notice Creates the account if needed and runs its first conversion and payment, in one transaction.
    function createAndConvert(
        bytes32 signerHash,
        bytes32 recoveryHash,
        QuantumAccount.Conversion calldata c,
        bytes calldata publicKey,
        bytes calldata signature
    ) external returns (address account) {
        account = createAccount(signerHash, recoveryHash);
        QuantumAccount(payable(account)).convertAndPay(c, publicKey, signature);
    }

    function accountAddress(bytes32 signerHash, bytes32 recoveryHash) public view returns (address) {
        return Clones.predictDeterministicAddress(implementation, _salt(signerHash, recoveryHash));
    }

    function _salt(bytes32 signerHash, bytes32 recoveryHash) private pure returns (bytes32) {
        return keccak256(abi.encode(signerHash, recoveryHash));
    }
}
