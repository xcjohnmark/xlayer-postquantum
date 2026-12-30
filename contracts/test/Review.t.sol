// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {QuantumAccount} from "../src/QuantumAccount.sol";
import {QuantumAccountFactory} from "../src/QuantumAccountFactory.sol";
import {PQVerifier} from "../src/PQVerifier.sol";
import {Coin, Pool} from "./SellAndPay.t.sol";

/// @dev Says "false" instead of failing.
contract LyingCoin {
    mapping(address => uint256) public balanceOf;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function transfer(address, uint256) external pure returns (bool) {
        return false;
    }
}

/// @dev Returns nothing at all, like the oldest dollar tokens.
contract SilentCoin {
    mapping(address => uint256) public balanceOf;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function transfer(address to, uint256 amount) external {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
    }
}

/// @dev Keeps the stock and pays with money that was already on its way to the owner from someone else.
contract CourierPool {
    address private friend;
    bytes private friendsPayment;

    function arm(address friend_, bytes calldata payment) external {
        (friend, friendsPayment) = (friend_, payment);
    }

    function swap(address, bool zeroForOne, int256, uint160, bytes calldata) external returns (int256, int256) {
        (int256 a, int256 b) = zeroForOne ? (int256(1e18), int256(-1)) : (int256(-1), int256(1e18));
        QuantumAccount(payable(msg.sender)).uniswapV3SwapCallback(a, b, "");
        (bool ok,) = friend.call(friendsPayment);
        require(ok, "friend's payment failed");
        return (0, 0);
    }
}

/// @notice Tests written during the security review (contracts/REVIEW.md) to settle a question about one rule each.
contract ReviewTest is Test {
    QuantumAccountFactory private factory;
    QuantumAccount private account;
    QuantumAccount private friend;
    Coin private stock;
    Coin private cash;
    Pool private pool;

    address private shop = makeAddr("shop");
    address private feeTo = makeAddr("fees");
    bytes private pk = new bytes(1952);
    bytes private sig = new bytes(3309);

    function setUp() public {
        vm.chainId(196);
        vm.warp(1_800_000_000);
        vm.etch(PQVerifier.ML_DSA_65, hex"60005f5260205ff3");
        factory = new QuantumAccountFactory();
        account = QuantumAccount(payable(factory.createAccount(keccak256(pk), 0)));
        friend = QuantumAccount(payable(factory.createAccount(keccak256(pk), bytes32(uint256(1)))));
        stock = new Coin("wAAPLx", 18);
        cash = new Coin("USDC", 6);
        pool = new Pool(stock, cash);
        stock.mint(address(account), 10e18);
        cash.mint(address(account), 1_000e6);
        cash.mint(address(pool), 1_000_000e6);
        vm.deal(address(account), 1 ether);
    }

    /// R20, R21: whoever delivers an instruction chooses the gas. Too little must undo everything, never leave the nonce
    /// or the payment ID used up, or half of a payment made.
    function testFuzz_tooLittleGasChangesNothing(uint256 gas_, uint8 which) public {
        gas_ = bound(gas_, 21_000, 700_000);
        (bytes memory call_, bytes32 id) = _instruction(which % 4);
        (bool ok,) = address(account).call{gas: gas_}(call_);
        assertEq(account.nonce(), ok ? 1 : 0);
        assertEq(account.paid(id), ok);
        uint256 shopGot = which % 4 == 1 ? shop.balance : cash.balanceOf(shop);
        uint256 feeGot = which % 4 == 1 ? feeTo.balance : cash.balanceOf(feeTo);
        assertEq(shopGot, ok ? (which % 4 == 1 ? 0.1 ether : 20e6) : 0);
        assertEq(feeGot, ok ? (which % 4 == 1 ? 0.0005 ether : 0.1e6) : 0);
    }

    /// A token that says "no" without failing must not count as paid; one that says nothing is fine if it moved money.
    function test_onlyTokensThatReallyPayCount() public {
        LyingCoin liar = new LyingCoin();
        liar.mint(address(account), 100);
        QuantumAccount.Payment memory p = _payment(address(liar), 100, 0);
        _accept(account.hashPayment(p));
        vm.expectRevert();
        account.pay(p, pk, sig);
        assertEq(account.nonce(), 0);

        SilentCoin silent = new SilentCoin();
        silent.mint(address(account), 100);
        p = _payment(address(silent), 100, 0);
        _accept(account.hashPayment(p));
        account.pay(p, pk, sig);
        assertEq(silent.balanceOf(shop), 100);

        p = _payment(makeAddr("not a token"), 100, 0);
        p.nonce = 1;
        _accept(account.hashPayment(p));
        vm.expectRevert();
        account.pay(p, pk, sig);
    }

    /// R11: no part of a payment, the fee included, may go to the contract of the token it is paid in.
    function test_theFeeCannotGoToTheTokenItself() public {
        QuantumAccount.Payment memory p = _payment(address(cash), 1e6, 1);
        p.feeTo = address(cash);
        _accept(account.hashPayment(p));
        vm.expectRevert(QuantumAccount.InvalidRecipient.selector);
        account.pay(p, pk, sig);

        QuantumAccount.Sale memory s = _sale(address(pool));
        s.feeTo = address(cash);
        _accept(account.hashSale(s));
        vm.expectRevert(QuantumAccount.InvalidRecipient.selector);
        account.sellAndPay(s, pk, sig);

        QuantumAccount.Conversion memory c = _conversion();
        c.feeTo = address(cash);
        _accept(account.hashConversion(c));
        vm.expectRevert(QuantumAccount.InvalidRecipient.selector);
        account.convertAndPay(c, pk, sig);
    }

    /// The accepted limit of checking balances (REVIEW.md, A2): a dishonest pool can count a friend's payment as its own.
    /// What this proves is that the loss stops at the signed maximum. The wallet only offers reviewed pools.
    function test_knownLimit_aDishonestPoolTakesAtMostTheSignedMaximum() public {
        CourierPool courier = new CourierPool();
        cash.mint(address(friend), 20.1e6);
        QuantumAccount.Payment memory p = _payment(address(cash), 20.1e6, 0);
        p.to = address(account);
        vm.mockCall(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, friend.hashPayment(p)), abi.encode(1));
        courier.arm(address(friend), abi.encodeCall(QuantumAccount.pay, (p, pk, sig)));
        QuantumAccount.Sale memory s = _sale(address(courier));
        s.maxSold = 1e18;
        _accept(account.hashSale(s));
        account.sellAndPay(s, pk, sig);
        assertEq(stock.balanceOf(address(account)), 10e18 - s.maxSold, "never more than was signed");
        assertEq(cash.balanceOf(shop), 20e6, "the shop is still paid exactly");
        assertEq(cash.balanceOf(address(account)), 1_000e6, "and the owner's own cash is untouched");
    }

    /// If a conversion is kept, `Paid` carries the signed minimum. `Converted` says what really arrived.
    function test_aKeptConversionReportsTheMinimumInPaid() public {
        QuantumAccount.Conversion memory c = _conversion();
        (c.to, c.amount) = (address(account), 19e6);
        _accept(account.hashConversion(c));
        vm.expectEmit(address(account));
        emit QuantumAccount.Converted(c.paymentId, address(stock), address(pool), address(cash), 0.1005e18, 20.1e6);
        vm.expectEmit(address(account));
        emit QuantumAccount.Paid(c.paymentId, address(cash), address(account), 19e6, 0.1e6, feeTo, 0);
        account.convertAndPay(c, pk, sig);
        assertEq(cash.balanceOf(address(account)), 1_020e6);
    }

    /// R16, R17: an instruction that changes keys is as strict as a payment. No field can be altered, none runs twice or
    /// late, and one kind can't be passed off as another.
    function testFuzz_keyInstructionsAreExact(bytes32 newSigner, bytes32 newRecovery, bytes32 other) public {
        vm.assume(newSigner != 0 && other != 0 && other != newSigner && other != newRecovery);
        uint256 deadline = vm.getBlockTimestamp() + 1 minutes;
        bytes32 typeHash = keccak256("SetKeys(bytes32 signerHash,bytes32 recoveryHash,uint256 nonce,uint256 deadline)");
        _accept(_digest(keccak256(abi.encode(typeHash, newSigner, newRecovery, 0, deadline))));

        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.setKeys(other, newRecovery, 0, deadline, pk, sig);
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.setKeys(newSigner, other, 0, deadline, pk, sig);
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.setKeys(newSigner, newRecovery, 0, deadline + 1, pk, sig);
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.WrongNonce.selector, 0));
        account.setKeys(newSigner, newRecovery, 1, deadline, pk, sig);
        QuantumAccount.Payment memory p = _payment(address(cash), 1, 0);
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.pay(p, pk, sig);

        uint256 snapshot = vm.snapshotState();
        vm.warp(deadline + 1);
        vm.expectRevert(QuantumAccount.Expired.selector);
        account.setKeys(newSigner, newRecovery, 0, deadline, pk, sig);
        vm.revertToState(snapshot);

        account.setKeys(newSigner, newRecovery, 0, deadline, pk, sig);
        assertEq(account.signerHash(), newSigner);
        assertEq(account.recoveryHash(), newRecovery);
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.WrongNonce.selector, 1));
        account.setKeys(newSigner, newRecovery, 0, deadline, pk, sig);
    }

    /// Someone who stole the recovery key can start again after every cancel. Replacing the key ends it for good, even
    /// for a recovery they had already signed.
    function test_replacingAStolenRecoveryKeyEndsIt() public {
        bytes memory stolen = new bytes(32);
        bytes memory theirs = new bytes(7856);
        account = QuantumAccount(payable(factory.createAccount(keccak256(pk), keccak256(stolen))));
        uint256 deadline = vm.getBlockTimestamp() + 1 minutes;
        for (uint256 i = 0; i < 3; ++i) {
            _acceptRecovery(stolen, theirs, i, deadline);
        }

        account.startRecovery("thief", 0, deadline, stolen, theirs);
        _accept(
            _digest(keccak256(abi.encode(keccak256("CancelRecovery(uint256 nonce,uint256 deadline)"), 0, deadline)))
        );
        account.cancelRecovery(0, deadline, pk, sig);
        account.startRecovery("thief", 1, deadline, stolen, theirs);
        assertGt(account.recoveryReadyAt(), 0, "a cancel alone doesn't stop them");

        bytes32 typeHash = keccak256("SetKeys(bytes32 signerHash,bytes32 recoveryHash,uint256 nonce,uint256 deadline)");
        _accept(_digest(keccak256(abi.encode(typeHash, keccak256(pk), bytes32("new"), 1, deadline))));
        account.setKeys(keccak256(pk), "new", 1, deadline, pk, sig);
        assertEq(account.recoveryReadyAt(), 0);
        vm.expectRevert(QuantumAccount.WrongKey.selector);
        account.startRecovery("thief", 2, deadline, stolen, theirs);
    }

    /*//////////////////////////////////////////////////////////////
                                 HELPERS
    //////////////////////////////////////////////////////////////*/

    function _instruction(uint256 which) private returns (bytes memory call_, bytes32 id) {
        if (which < 2) {
            QuantumAccount.Payment memory p =
                which == 0 ? _payment(address(cash), 20e6, 0.1e6) : _payment(address(0), 0.1 ether, 0.0005 ether);
            _accept(account.hashPayment(p));
            return (abi.encodeCall(QuantumAccount.pay, (p, pk, sig)), p.paymentId);
        }
        if (which == 2) {
            QuantumAccount.Sale memory s = _sale(address(pool));
            _accept(account.hashSale(s));
            return (abi.encodeCall(QuantumAccount.sellAndPay, (s, pk, sig)), s.paymentId);
        }
        QuantumAccount.Conversion memory c = _conversion();
        _accept(account.hashConversion(c));
        return (abi.encodeCall(QuantumAccount.convertAndPay, (c, pk, sig)), c.paymentId);
    }

    function _payment(address token, uint256 amount, uint256 fee) private view returns (QuantumAccount.Payment memory) {
        return QuantumAccount.Payment(token, shop, amount, fee, feeTo, "1", 0, vm.getBlockTimestamp() + 1 minutes);
    }

    /// @dev $20.00 and a $0.10 fee, at $200 a share.
    function _sale(address from) private view returns (QuantumAccount.Sale memory) {
        return QuantumAccount.Sale({
            stock: address(stock),
            maxSold: 0.102e18,
            pool: from,
            cash: address(cash),
            to: shop,
            amount: 20e6,
            fee: 0.1e6,
            feeTo: feeTo,
            paymentId: "1",
            nonce: 0,
            deadline: vm.getBlockTimestamp() + 1 minutes
        });
    }

    function _conversion() private view returns (QuantumAccount.Conversion memory c) {
        c.steps = new QuantumAccount.Step[](1);
        c.steps[0] = QuantumAccount.Step(
            QuantumAccount.Action.Buy, address(pool), address(stock), address(cash), 0.102e18, 20.1e6
        );
        (c.token, c.to, c.amount) = (address(cash), shop, 20e6);
        (c.feeToken, c.fee, c.feeTo) = (address(cash), 0.1e6, feeTo);
        (c.paymentId, c.deadline) = ("1", vm.getBlockTimestamp() + 1 minutes);
    }

    function _digest(bytes32 structHash) private view returns (bytes32) {
        return keccak256(abi.encodePacked(hex"1901", account.domainSeparator(), structHash));
    }

    function _acceptRecovery(bytes memory key, bytes memory signature, uint256 nonce, uint256 deadline) private {
        bytes32 typeHash = keccak256("StartRecovery(bytes32 newSignerHash,uint256 recoveryNonce,uint256 deadline)");
        bytes32 digest = _digest(keccak256(abi.encode(typeHash, bytes32("thief"), nonce, deadline)));
        vm.mockCall(PQVerifier.SLH_DSA_SHA2_128S, abi.encodePacked(key, digest, signature), abi.encode(1));
    }

    function _accept(bytes32 digest) private {
        vm.mockCall(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, digest), abi.encode(1));
    }
}
