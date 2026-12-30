// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {QuantumAccount} from "../src/QuantumAccount.sol";
import {QuantumAccountFactory} from "../src/QuantumAccountFactory.sol";
import {PQVerifier} from "../src/PQVerifier.sol";
import {Coin, Pool} from "./SellAndPay.t.sol";

/// @dev Takes the stock, then runs another signed instruction of the same owner. Without a lock, the cash that instruction
///      raises looks like this pool's payment. If it is `gift`ed, it pays after all, so the refusal can be read afterwards.
contract ThiefPool {
    Coin private immutable cash;
    bytes private next;
    bytes4 public refusedWith;

    constructor(Coin cash_) {
        cash = cash_;
    }

    function arm(bytes calldata next_) external {
        next = next_;
    }

    function swap(address, bool zeroForOne, int256, uint160, bytes calldata) external returns (int256, int256) {
        (int256 a, int256 b) = zeroForOne ? (int256(1e18), int256(-1)) : (int256(-1), int256(1e18));
        QuantumAccount(payable(msg.sender)).uniswapV3SwapCallback(a, b, "");
        (bool ok, bytes memory err) = msg.sender.call(next);
        refusedWith = ok ? bytes4(0) : bytes4(err);
        cash.transfer(msg.sender, cash.balanceOf(address(this)));
        return (0, 0);
    }
}

/// @dev Pays without collecting, delivers the instruction itself, and tries to collect afterwards in the same transaction.
contract LatePool {
    Coin private immutable cash;

    constructor(Coin cash_) {
        cash = cash_;
    }

    function swap(address to, bool, int256, uint160, bytes calldata) external returns (int256, int256) {
        cash.transfer(to, cash.balanceOf(address(this)));
        return (0, 0);
    }

    function deliverThenCollect(QuantumAccount account, bytes calldata instruction) external returns (bytes4 err) {
        (bool ok,) = address(account).call(instruction);
        require(ok, "not delivered");
        try account.uniswapV3SwapCallback(1, 1, "") {}
        catch (bytes memory e) {
            err = bytes4(e);
        }
    }
}

/// @notice One instruction runs at a time, and a pool's right to be paid ends with its trade.
contract ReentryTest is Test {
    bytes private pk = new bytes(1952);
    bytes private sig = new bytes(3309);
    QuantumAccount private account;
    ThiefPool private thief;
    Coin private cash;
    Coin private apple;
    Coin private tesla;
    Pool private honest;

    function setUp() public {
        vm.chainId(196);
        vm.warp(1_800_000_000);
        vm.etch(PQVerifier.ML_DSA_65, hex"60005f5260205ff3");
        account = QuantumAccount(payable(new QuantumAccountFactory().createAccount(keccak256(pk), 0)));
        cash = new Coin("USDC", 6);
        apple = new Coin("wAAPLx", 18);
        tesla = new Coin("wTSLAx", 18);
        honest = new Pool(tesla, cash);
        thief = new ThiefPool(cash);
        cash.mint(address(honest), 1_000_000e6);
        apple.mint(address(account), 1e18);
        tesla.mint(address(account), 1e18);
    }

    function test_aPoolCannotPassOffTheNextSaleAsItsOwnPayment() public {
        QuantumAccount.Sale memory second = _sale(tesla, address(honest), 1);
        _sign(second);
        thief.arm(abi.encodeCall(QuantumAccount.sellAndPay, (second, pk, sig)));
        QuantumAccount.Sale memory first = _sale(apple, address(thief), 0);
        _sign(first);
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.TooLittleCash.selector, 0, 200e6));
        account.sellAndPay(first, pk, sig);
        assertEq(apple.balanceOf(address(account)), 1e18);
        assertEq(tesla.balanceOf(address(account)), 1e18);
    }

    /// Every function that needs a signature or changes the keys is behind the same lock.
    function test_nothingRunsInsideAnInstruction() public {
        QuantumAccount.Payment memory p;
        QuantumAccount.Conversion memory c;
        bytes[6] memory calls = [
            abi.encodeCall(QuantumAccount.pay, (p, pk, sig)),
            abi.encodeCall(QuantumAccount.convertAndPay, (c, pk, sig)),
            abi.encodeCall(QuantumAccount.setKeys, (bytes32(uint256(1)), 0, 1, type(uint256).max, pk, sig)),
            abi.encodeCall(QuantumAccount.cancelRecovery, (1, type(uint256).max, pk, sig)),
            abi.encodeCall(QuantumAccount.startRecovery, (bytes32(uint256(1)), 0, type(uint256).max, pk, sig)),
            abi.encodeCall(QuantumAccount.finishRecovery, ())
        ];
        for (uint256 i = 0; i < calls.length; ++i) {
            thief.arm(calls[i]);
            cash.mint(address(thief), 200e6);
            apple.mint(address(account), 1e18);
            QuantumAccount.Sale memory s = _sale(apple, address(thief), i);
            _sign(s);
            account.sellAndPay(s, pk, sig);
            assertEq(thief.refusedWith(), ReentrancyGuardTransient.ReentrancyGuardReentrantCall.selector);
        }
    }

    function test_aPoolCannotCollectOnceTheTradeIsOver() public {
        LatePool late = new LatePool(cash);
        cash.mint(address(late), 200e6);
        QuantumAccount.Sale memory s = _sale(apple, address(late), 0);
        _sign(s);
        bytes memory instruction = abi.encodeCall(QuantumAccount.sellAndPay, (s, pk, sig));
        assertEq(late.deliverThenCollect(account, instruction), QuantumAccount.UnexpectedCallback.selector);
        assertEq(apple.balanceOf(address(account)), 1e18);
    }

    function _sale(Coin stock, address pool, uint256 nonce) private view returns (QuantumAccount.Sale memory) {
        return QuantumAccount.Sale({
            stock: address(stock),
            maxSold: 1e18,
            pool: pool,
            cash: address(cash),
            to: address(account),
            amount: 200e6,
            fee: 0,
            feeTo: address(0),
            paymentId: bytes32(nonce + 1),
            nonce: nonce,
            deadline: vm.getBlockTimestamp() + 1 minutes
        });
    }

    function _sign(QuantumAccount.Sale memory s) private {
        vm.mockCall(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, account.hashSale(s)), abi.encode(1));
    }
}
