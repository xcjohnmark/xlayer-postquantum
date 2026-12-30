// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @notice Used only by tests/live. `eth_call` places this code at a token holder's address for the length of one call,
///         deploys the factory and runs a list of calls. Nothing is sent or stored. Never deployed.
contract Batch {
    struct Call {
        address to;
        bytes data;
    }

    struct Result {
        bool ok;
        bytes data;
        uint256 gasUsed;
    }

    /// @dev Lets a test buy real stock in a real pool with the cash this address holds. `data` is the token to pay with.
    function uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata data) external {
        uint256 owed = uint256(amount0Delta > 0 ? amount0Delta : amount1Delta);
        (bool ok,) =
            abi.decode(data, (address)).call(abi.encodeWithSignature("transfer(address,uint256)", msg.sender, owed));
        require(ok, "pool not paid");
    }

    function run(bytes memory initCode, Call[] calldata calls) external returns (address made, Result[] memory out) {
        assembly ("memory-safe") {
            made := create2(0, add(initCode, 32), mload(initCode), 0)
        }
        require(made != address(0), "deploy failed");
        out = new Result[](calls.length);
        for (uint256 i = 0; i < calls.length; ++i) {
            uint256 before = gasleft();
            (out[i].ok, out[i].data) = calls[i].to.call(calls[i].data);
            out[i].gasUsed = before - gasleft();
        }
    }
}
