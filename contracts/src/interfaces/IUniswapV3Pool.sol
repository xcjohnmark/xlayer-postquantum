// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @notice The one function QuantumAccount uses on a Uniswap v3 pool.
interface IUniswapV3Pool {
    function swap(
        address recipient,
        bool zeroForOne,
        int256 amountSpecified,
        uint160 sqrtPriceLimitX96,
        bytes calldata data
    ) external returns (int256 amount0, int256 amount1);
}
