// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @title PQVerifier
/// @notice Calls X Layer's built-in post-quantum signature verifiers.
/// @dev Fails closed. On a chain without the precompiles a call to these addresses succeeds with EMPTY return data, so
///      a result only counts when it is exactly 32 bytes and equal to 1. The two schemes order their input differently.
library PQVerifier {
    address internal constant ML_DSA_65 = 0x786C617965720000000000000000000000000100;
    address internal constant SLH_DSA_SHA2_128S = 0x786C617965720000000000000000000000000101;

    uint256 internal constant ML_DSA_PK_LEN = 1952;
    uint256 internal constant ML_DSA_SIG_LEN = 3309;
    uint256 internal constant SLH_DSA_PK_LEN = 32;
    uint256 internal constant SLH_DSA_SIG_LEN = 7856;

    /// @dev ML-DSA-65 (FIPS 204), empty context. Input: publicKey ‖ signature ‖ message.
    function verifyMlDsa(bytes calldata publicKey, bytes32 message, bytes calldata signature)
        internal
        view
        returns (bool)
    {
        if (publicKey.length != ML_DSA_PK_LEN || signature.length != ML_DSA_SIG_LEN) return false;
        return _check(ML_DSA_65, abi.encodePacked(publicKey, signature, message));
    }

    /// @dev SLH-DSA-SHA2-128s (FIPS 205), empty context. Input: publicKey ‖ message ‖ signature.
    function verifySlhDsa(bytes calldata publicKey, bytes32 message, bytes calldata signature)
        internal
        view
        returns (bool)
    {
        if (publicKey.length != SLH_DSA_PK_LEN || signature.length != SLH_DSA_SIG_LEN) return false;
        return _check(SLH_DSA_SHA2_128S, abi.encodePacked(publicKey, message, signature));
    }

    function _check(address verifier, bytes memory input) private view returns (bool) {
        (bool ok, bytes memory out) = verifier.staticcall(input);
        return ok && out.length == 32 && abi.decode(out, (uint256)) == 1;
    }
}
