// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test, Vm} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {QuantumAccount} from "../src/QuantumAccount.sol";
import {QuantumAccountFactory} from "../src/QuantumAccountFactory.sol";
import {PQVerifier} from "../src/PQVerifier.sol";
import {Coin} from "./SellAndPay.t.sol";

/// @dev A wrapped stock. Its rate rises when plain stock is given to it, as a dividend does.
contract Wrapper is ERC4626 {
    constructor(Coin plain) ERC20("wrapped", "w") ERC4626(plain) {}
}

/// @dev Takes only half of what it was approved for, or gives nothing back, or asks for more than it was approved for.
contract BadWrapper is ERC20("bad", "bad") {
    enum Trick {
        TakesHalf,
        KeepsAll,
        AsksForMore
    }

    Coin private immutable plain;
    Trick public trick;

    constructor(Coin plain_) {
        plain = plain_;
    }

    function set(Trick trick_) external {
        trick = trick_;
    }

    function deposit(uint256 assets, address to) external returns (uint256) {
        plain.transferFrom(msg.sender, address(this), trick == Trick.TakesHalf ? assets / 2 : assets);
        if (trick == Trick.AsksForMore) plain.transferFrom(msg.sender, address(this), 1);
        if (trick != Trick.KeepsAll) _mint(to, assets);
        return assets;
    }

    function takeMore(address from) external {
        plain.transferFrom(from, address(this), 1);
    }
}

/// @dev Trades two coins at a fixed price in both directions, exact input or exact output, like a Uniswap v3 pool.
contract Market {
    enum Trick {
        None,
        KeepsThePayment,
        PaysShort,
        AsksTwice,
        AsksForMore,
        HalfFilled
    }

    Coin private immutable lower;
    Coin private immutable higher;
    uint256 private immutable lowerValue;
    uint256 private immutable higherValue;
    Trick public trick;

    /// @param valueA What one smallest unit of `a` is worth, in any unit shared with `valueB`.
    constructor(address a, address b, uint256 valueA, uint256 valueB) {
        (lower, higher, lowerValue, higherValue) =
            a < b ? (Coin(a), Coin(b), valueA, valueB) : (Coin(b), Coin(a), valueB, valueA);
    }

    function set(Trick trick_) external {
        trick = trick_;
    }

    function swap(address to, bool zeroForOne, int256 specified, uint160, bytes calldata)
        external
        returns (int256, int256)
    {
        (uint256 vIn, uint256 vOut) = zeroForOne ? (lowerValue, higherValue) : (higherValue, lowerValue);
        uint256 paid;
        uint256 owed;
        if (specified > 0) (owed, paid) = (uint256(specified), uint256(specified) * vIn / vOut);
        else (owed, paid) = ((uint256(-specified) * vOut + vIn - 1) / vIn, uint256(-specified));
        if (trick == Trick.HalfFilled) (owed, paid) = (owed / 2, paid / 2);
        if (trick == Trick.PaysShort) --paid;
        if (trick == Trick.AsksForMore) owed += 1;
        if (trick != Trick.KeepsThePayment) (zeroForOne ? higher : lower).transfer(to, paid);
        _collect(zeroForOne, owed, paid);
        if (trick == Trick.AsksTwice) _collect(zeroForOne, owed, paid);
        return (0, 0);
    }

    function _collect(bool zeroForOne, uint256 owed, uint256 paid) private {
        (int256 a, int256 b) = zeroForOne ? (int256(owed), -int256(paid)) : (-int256(paid), int256(owed));
        QuantumAccount(payable(msg.sender)).uniswapV3SwapCallback(a, b, "");
    }
}

/// @notice Wrapping, swapping and paying from several stocks in one signed instruction. Signatures are stand-ins, as in
///         QuantumAccount.t.sol; real signatures, wrappers and pools are used by `npm run test:live`.
contract ConvertAndPayTest is Test {
    QuantumAccountFactory private factory;
    QuantumAccount private account;

    Coin private plain; // AAPLx
    Wrapper private aapl; // wAAPLx, $200
    Coin private tsla; // wTSLAx, $400
    Coin private spy; // wSPYx, $500
    Coin private usdc;
    Coin private usdg;
    Market private aaplPool; // against USDC
    Market private tslaPool; // against USDC
    Market private spyPool; // against USDG
    Market private dollarPool;

    address private shop = makeAddr("shop");
    address private feeTo = makeAddr("fees");
    address private relayer = makeAddr("relayer");
    bytes private pk = new bytes(1952);
    bytes private sig = new bytes(3309);

    function setUp() public {
        vm.chainId(196);
        vm.warp(1_800_000_000);
        vm.etch(PQVerifier.ML_DSA_65, hex"60005f5260205ff3");
        factory = new QuantumAccountFactory();
        account = QuantumAccount(payable(factory.createAccount(keccak256(pk), 0)));
        _world(type(uint256).max);
    }

    /// @dev Pools order their two tokens by address, so each `seed` gives another mix of directions.
    function _world(uint256 seed) private {
        bytes32 salt = keccak256(abi.encode("world", seed));
        plain = new Coin{salt: salt}("AAPLx", 18);
        aapl = new Wrapper{salt: salt}(plain);
        tsla = new Coin{salt: salt}("wTSLAx", 18);
        spy = new Coin{salt: salt}("wSPYx", 18);
        usdc = new Coin{salt: salt}("USDC", 6);
        usdg = new Coin{salt: salt}("USDG", 6);
        aaplPool = new Market(address(aapl), address(usdc), 200, 1e12);
        tslaPool = new Market(address(tsla), address(usdc), 400, 1e12);
        spyPool = new Market(address(spy), address(usdg), 500, 1e12);
        dollarPool = new Market(address(usdc), address(usdg), 1, 1);

        plain.mint(address(this), 20_000e18);
        plain.approve(address(aapl), type(uint256).max);
        aapl.deposit(10e18, address(account));
        aapl.deposit(10_000e18, address(aaplPool));
        plain.mint(address(account), 3e18);
        tsla.mint(address(account), 10e18);
        tsla.mint(address(tslaPool), 10_000e18);
        spy.mint(address(spyPool), 10_000e18);
        address[4] memory pools = [address(aaplPool), address(tslaPool), address(spyPool), address(dollarPool)];
        for (uint256 i = 0; i < 4; ++i) {
            usdc.mint(pools[i], 1_000_000e6);
            usdg.mint(pools[i], 1_000_000e6);
        }
    }

    /*//////////////////////////////////////////////////////////////
                                WRAPPING
    //////////////////////////////////////////////////////////////*/

    /// Plain stock arrives, and is spent like any other: wrapped, sold, and the shop is paid exactly.
    function test_plainStockCanBeSpent() public {
        aapl.transfer(address(0xdead), aapl.balanceOf(address(this)));
        QuantumAccount.Conversion memory c = _pays(address(usdc), 100e6, 0.5e6);
        c.steps = _two(
            _step(QuantumAccount.Action.Wrap, address(0), address(plain), address(aapl), 0.51e18, 0.51e18),
            _step(QuantumAccount.Action.Buy, address(aaplPool), address(aapl), address(usdc), 0, 100.5e6)
        );
        _run(c);
        assertEq(usdc.balanceOf(shop), 100e6);
        assertEq(usdc.balanceOf(feeTo), 0.5e6);
        assertEq(plain.balanceOf(address(account)), 2.49e18);
        assertEq(aapl.balanceOf(address(account)), 10e18 + 0.0075e18, "what wasn't needed stays, wrapped");
        assertEq(plain.allowance(address(account), address(aapl)), 0, "no approval is left behind");
    }

    /// TC1.9, after a dividend has raised the rate.
    function test_wrapAndUnwrapGiveTheSameSharesBack() public {
        plain.mint(address(aapl), 1_234.56789e18);
        QuantumAccount.Conversion memory c = _keeps(address(aapl), aapl.previewDeposit(1e18));
        c.steps = _one(_step(QuantumAccount.Action.Wrap, address(0), address(plain), address(aapl), 1e18, c.amount));
        _run(c);
        uint256 wrapped = aapl.balanceOf(address(account)) - 10e18;
        assertLt(wrapped, 1e18, "one wrapped token is worth more than one share");
        assertEq(plain.balanceOf(address(account)), 2e18);

        c = _keeps(address(plain), 1e18 - 1);
        (c.nonce, c.paymentId) = (1, "2");
        c.steps =
            _one(_step(QuantumAccount.Action.Unwrap, address(0), address(aapl), address(plain), wrapped, 1e18 - 1));
        _run(c);
        assertApproxEqAbs(plain.balanceOf(address(account)), 3e18, 1);
        assertEq(aapl.balanceOf(address(account)), 10e18);
        assertEq(plain.allowance(address(account), address(aapl)), 0);
    }

    /// Someone who only accepts the plain form can be paid from the wrapped one.
    function test_canUnwrapToPaySomeone() public {
        QuantumAccount.Conversion memory c = _pays(address(plain), 1e18, 0.005e18);
        c.steps =
            _one(_step(QuantumAccount.Action.Unwrap, address(0), address(aapl), address(plain), 1.005e18, 1.005e18));
        _run(c);
        assertEq(plain.balanceOf(shop), 1e18);
        assertEq(plain.balanceOf(address(account)), 3e18, "the plain stock already held is not touched");
    }

    function test_aBadWrapperGetsOneExactApprovalAndKeepsNoClaim() public {
        BadWrapper bad = new BadWrapper(plain);
        QuantumAccount.Conversion memory c = _keeps(address(bad), 1e18);
        c.steps = _one(_step(QuantumAccount.Action.Wrap, address(0), address(plain), address(bad), 1e18, 1e18));
        bad.set(BadWrapper.Trick.KeepsAll);
        _refused(c, abi.encodeWithSelector(QuantumAccount.TooLittleCash.selector, 0, 1e18));
        bad.set(BadWrapper.Trick.AsksForMore);
        _refused(c, "");
        bad.set(BadWrapper.Trick.TakesHalf);
        _run(c);
        assertEq(plain.balanceOf(address(account)), 2.5e18);
        assertEq(plain.allowance(address(account), address(bad)), 0, "the unused half can't be taken later");
        vm.expectRevert();
        bad.takeMore(address(account));
    }

    /*//////////////////////////////////////////////////////////////
                             STOCK TO STOCK
    //////////////////////////////////////////////////////////////*/

    /// TC1.10: Apple in, an exact amount of SPY out to a friend, through two different dollars, one fee in dollars.
    function test_paysSomeoneInAnotherStockAcrossTwoDollars() public {
        for (uint256 seed = 0; seed < 8; ++seed) {
            _world(seed);
            QuantumAccount.Conversion memory c = _pays(address(spy), 0.1e18, 0.25e6);
            (c.feeToken, c.nonce, c.paymentId) = (address(usdc), seed, bytes32(seed + 1));
            c.steps = _three(
                _step(QuantumAccount.Action.Buy, address(aaplPool), address(aapl), address(usdc), 0.253e18, 50.35e6),
                _step(QuantumAccount.Action.Sell, address(dollarPool), address(usdc), address(usdg), 0, 50.05e6),
                _step(QuantumAccount.Action.Buy, address(spyPool), address(usdg), address(spy), 0, 0.1e18)
            );
            _sign(c);
            _expectConverted(c.paymentId, address(aapl), address(aaplPool), address(usdc), 0.25175e18, 50.35e6);
            _expectConverted(c.paymentId, address(usdc), address(dollarPool), address(usdg), 50.1e6, 50.1e6);
            _expectConverted(c.paymentId, address(usdg), address(spyPool), address(spy), 50e6, 0.1e18);
            vm.expectEmit(address(account));
            emit QuantumAccount.Paid(c.paymentId, address(spy), shop, 0.1e18, 0, feeTo, seed);
            vm.expectEmit(address(account));
            emit QuantumAccount.FeePaid(c.paymentId, address(usdc), feeTo, 0.25e6);
            vm.prank(relayer);
            account.convertAndPay(c, pk, sig);

            assertEq(spy.balanceOf(shop), 0.1e18);
            assertEq(usdc.balanceOf(feeTo), 0.25e6);
            assertEq(aapl.balanceOf(address(account)), 10e18 - 0.25175e18);
            assertEq(usdc.balanceOf(address(account)), 0);
            assertEq(usdg.balanceOf(address(account)), 0.1e6, "the margin is the owner's");
        }
    }

    /// Swapping a whole holding leaves nothing behind: no dust of the old stock, no dollars in the middle.
    function test_swapsEverythingAndLeavesNoDust() public {
        usdc.mint(address(account), 500e6);
        QuantumAccount.Conversion memory c = _keeps(address(spy), 3.9e18);
        (c.feeToken, c.fee) = (address(usdc), 10e6);
        c.steps = _three(
            _step(QuantumAccount.Action.Sell, address(aaplPool), address(aapl), address(usdc), 10e18, 1_980e6),
            _step(QuantumAccount.Action.Sell, address(dollarPool), address(usdc), address(usdg), 0, 1_970e6),
            _step(QuantumAccount.Action.Sell, address(spyPool), address(usdg), address(spy), 0, 3.9e18)
        );
        _run(c);
        assertEq(aapl.balanceOf(address(account)), 0);
        assertEq(usdg.balanceOf(address(account)), 0);
        assertEq(spy.balanceOf(address(account)), 3.98e18, "$2,000 less the $10 fee");
        assertEq(usdc.balanceOf(address(account)), 500e6, "cash already held is not swept into the swap");
        assertEq(usdc.balanceOf(feeTo), 10e6);
    }

    /*//////////////////////////////////////////////////////////////
                             SEVERAL SOURCES
    //////////////////////////////////////////////////////////////*/

    /// TC1.11: $30 of cash, some plain Apple, some wrapped Apple and some Tesla make one $100 payment.
    function test_paysFromCashAndSeveralStocksAtOnce() public {
        usdc.mint(address(account), 30e6);
        QuantumAccount.Conversion memory c = _pays(address(usdc), 100e6, 0.5e6);
        c.steps = new QuantumAccount.Step[](3);
        c.steps[0] = _step(QuantumAccount.Action.Wrap, address(0), address(plain), address(aapl), 0.1e18, 0.1e18);
        c.steps[1] = _step(QuantumAccount.Action.Buy, address(aaplPool), address(aapl), address(usdc), 0.153e18, 30.5e6);
        c.steps[2] = _step(QuantumAccount.Action.Buy, address(tslaPool), address(tsla), address(usdc), 0.101e18, 40e6);
        vm.recordLogs();
        _run(c);
        assertEq(usdc.balanceOf(shop), 100e6);
        assertEq(usdc.balanceOf(feeTo), 0.5e6);
        assertEq(usdc.balanceOf(address(account)), 0);
        assertEq(plain.balanceOf(address(account)), 2.9e18);
        assertEq(aapl.balanceOf(address(account)), 10e18 + 0.1e18 - 0.1525e18);
        assertEq(tsla.balanceOf(address(account)), 10e18 - 0.1e18);
        assertEq(_count(QuantumAccount.Paid.selector), 1, "one payment, however many sources");
        assertEq(account.nonce(), 1);
    }

    function test_canBePaidInPlainStockThenSpendItInTheFirstTransaction() public {
        bytes32 recovery = bytes32(uint256(1));
        address predicted = factory.accountAddress(keccak256(pk), recovery);
        plain.mint(predicted, 1e18);
        QuantumAccount.Conversion memory c = _pays(address(usdc), 100e6, 0.5e6);
        c.steps = _two(
            _step(QuantumAccount.Action.Wrap, address(0), address(plain), address(aapl), 1e18, 1e18),
            _step(QuantumAccount.Action.Buy, address(aaplPool), address(aapl), address(usdc), 0, 100.5e6)
        );
        _signFor(predicted, c);
        assertEq(factory.createAndConvert(keccak256(pk), recovery, c, pk, sig), predicted);
        assertEq(usdc.balanceOf(shop), 100e6);
    }

    /*//////////////////////////////////////////////////////////////
                             SIGNED LIMITS
    //////////////////////////////////////////////////////////////*/

    function test_eachLimitHolds() public {
        QuantumAccount.Conversion memory c = _twoSources();
        c.steps[1].amountIn = 0.1e18 - 1;
        _refused(c, abi.encodeWithSelector(QuantumAccount.TooMuchStock.selector, 0.1e18, 0.1e18 - 1));

        c = _keeps(address(usdc), 200e6);
        c.steps =
            _one(_step(QuantumAccount.Action.Sell, address(aaplPool), address(aapl), address(usdc), 1e18, 200e6 + 1));
        _refused(c, abi.encodeWithSelector(QuantumAccount.TooLittleCash.selector, 200e6, 200e6 + 1));
        c.steps[0].amountOut = 200e6;
        _run(c);
    }

    /// Keeping the result: the account must gain `amount` after the fee, whatever it held before.
    function test_keepingChecksWhatTheAccountGained() public {
        usdc.mint(address(account), 5_000e6);
        QuantumAccount.Conversion memory c = _keeps(address(usdc), 199e6 + 1);
        (c.feeToken, c.fee) = (address(usdc), 1e6);
        c.steps = _one(_step(QuantumAccount.Action.Sell, address(aaplPool), address(aapl), address(usdc), 1e18, 200e6));
        _refused(c, abi.encodeWithSelector(QuantumAccount.TooLittleCash.selector, 199e6, 199e6 + 1));
        c.amount = 199e6;
        _run(c);
        assertEq(usdc.balanceOf(address(account)), 5_199e6);
        c = _keeps(address(usdc), 1);
        (c.nonce, c.paymentId) = (1, "2");
        _refused(c, abi.encodeWithSelector(QuantumAccount.TooLittleCash.selector, 0, 1));
    }

    /// "Everything raised so far" is nothing if nothing was raised, even when the account holds plenty.
    function test_zeroNeverMeansWhatWasAlreadyHeld() public {
        usdc.mint(address(account), 5_000e6);
        QuantumAccount.Conversion memory c = _keeps(address(usdg), 1);
        c.steps = _one(_step(QuantumAccount.Action.Sell, address(dollarPool), address(usdc), address(usdg), 0, 1));
        _refused(c, abi.encodeWithSelector(QuantumAccount.InvalidAmount.selector));
    }

    function test_dishonestPoolsAreRefused() public {
        for (uint256 i = 0; i < 2; ++i) {
            QuantumAccount.Conversion memory c = _twoSources();
            bytes memory short = abi.encodeWithSelector(QuantumAccount.TooLittleCash.selector, 40e6 - 1, 40e6);
            bytes memory none = abi.encodeWithSelector(QuantumAccount.TooLittleCash.selector, 0, 40e6);
            bytes memory half = abi.encodeWithSelector(QuantumAccount.TooLittleCash.selector, 20e6, 40e6);
            bytes memory more = abi.encodeWithSelector(QuantumAccount.TooMuchStock.selector, 0.1e18 + 1, 0.1e18);
            (c.steps[1].action, c.steps[1].amountIn) =
            (i == 0 ? QuantumAccount.Action.Sell : QuantumAccount.Action.Buy, 0.1e18);
            // The account's own cash must not hide what a pool failed to pay.
            usdc.mint(address(account), 1_000e6);
            tslaPool.set(Market.Trick.PaysShort);
            _refused(c, short);
            tslaPool.set(Market.Trick.KeepsThePayment);
            _refused(c, none);
            tslaPool.set(Market.Trick.HalfFilled);
            _refused(c, half);
            tslaPool.set(Market.Trick.AsksForMore);
            _refused(c, more);
            tslaPool.set(Market.Trick.AsksTwice);
            _refused(c, abi.encodeWithSelector(QuantumAccount.UnexpectedCallback.selector));
        }
    }

    /// TC1.12: a problem in the last step undoes the first ones, the nonce and the payment ID included.
    function test_oneFailedStepUndoesEverything() public {
        QuantumAccount.Conversion memory c = _twoSources();
        c.steps[1].pool = makeAddr("not a pool");
        _refused(c, "");
        c = _twoSources();
        c.amount = 1_000_000e6;
        _refused(c, "");
    }

    /*//////////////////////////////////////////////////////////////
                             WHAT IS SIGNED
    //////////////////////////////////////////////////////////////*/

    /// The digest is EIP-712's, field by field, as wallets and packages/shared compute it.
    function test_digestIsEip712() public view {
        QuantumAccount.Conversion memory c = _twoSources();
        assertEq(account.hashConversion(c), _digest(address(account), c));
        c.steps = new QuantumAccount.Step[](0);
        assertEq(account.hashConversion(c), _digest(address(account), c));
    }

    function testFuzz_noFieldCanBeChanged(uint8 field, uint256 by) public {
        QuantumAccount.Conversion memory c = _twoSources();
        _sign(c);
        by = bound(by, 1, 1e18);
        field = uint8(bound(field, 0, 17));
        QuantumAccount.Step memory s = c.steps[by % 2];
        if (field == 0) c.token = _other(c.token, by);
        if (field == 1) c.to = _other(c.to, by);
        if (field == 2) c.amount += by;
        if (field == 3) c.feeToken = _other(c.feeToken, by);
        if (field == 4) c.fee += by;
        if (field == 5) c.feeTo = _other(c.feeTo, by);
        if (field == 6) c.paymentId = bytes32(uint256(c.paymentId) ^ by);
        if (field == 7) c.deadline += by;
        if (field == 8) s.action = QuantumAccount.Action((uint8(s.action) + 1 + by % 3) % 4);
        if (field == 9) s.pool = _other(s.pool, by);
        if (field == 10) s.tokenIn = _other(s.tokenIn, by);
        if (field == 11) s.tokenOut = _other(s.tokenOut, by);
        if (field == 12) s.amountIn += by;
        if (field == 13) s.amountOut += by;
        if (field == 14) (c.steps[0], c.steps[1]) = (c.steps[1], c.steps[0]);
        if (field == 15) c.steps = _one(s);
        if (field == 16) c.steps = _three(c.steps[0], c.steps[1], s);
        if (field == 17) c.steps = new QuantumAccount.Step[](0);
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.convertAndPay(c, pk, sig);
    }

    function test_runsOnceAndSharesPaymentIds() public {
        QuantumAccount.Conversion memory c = _twoSources();
        _run(c);
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.WrongNonce.selector, 1));
        account.convertAndPay(c, pk, sig);
        c.nonce = 1;
        _refused(c, abi.encodeWithSelector(QuantumAccount.AlreadyPaid.selector, c.paymentId));
        QuantumAccount.Payment memory p = QuantumAccount.Payment({
            token: address(tsla),
            to: shop,
            amount: 1,
            fee: 0,
            feeTo: address(0),
            paymentId: c.paymentId,
            nonce: 1,
            deadline: c.deadline
        });
        vm.mockCall(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, account.hashPayment(p)), abi.encode(1));
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.AlreadyPaid.selector, c.paymentId));
        account.pay(p, pk, sig);
    }

    function test_expiry() public {
        QuantumAccount.Conversion memory c = _twoSources();
        _sign(c);
        vm.warp(c.deadline + 1);
        vm.expectRevert(QuantumAccount.Expired.selector);
        account.convertAndPay(c, pk, sig);
    }

    function test_badInputs() public {
        QuantumAccount.Conversion memory c = _twoSources();
        c.amount = 0;
        _refused(c, abi.encodeWithSelector(QuantumAccount.InvalidAmount.selector));
        address[2] memory bad = [address(0), address(usdc)];
        for (uint256 i = 0; i < 2; ++i) {
            c = _twoSources();
            c.to = bad[i];
            _refused(c, abi.encodeWithSelector(QuantumAccount.InvalidRecipient.selector));
        }
        bad[1] = address(account);
        for (uint256 i = 0; i < 2; ++i) {
            c = _twoSources();
            c.feeTo = bad[i];
            _refused(c, abi.encodeWithSelector(QuantumAccount.InvalidRecipient.selector));
        }
        c = _twoSources();
        c.steps[1].amountOut = 0;
        _refused(c, abi.encodeWithSelector(QuantumAccount.InvalidAmount.selector));
        c = _twoSources();
        c.steps[1].tokenOut = c.steps[1].tokenIn;
        _refused(c, abi.encodeWithSelector(QuantumAccount.SameToken.selector));
    }

    /*//////////////////////////////////////////////////////////////
                          ANY STEPS WHATSOEVER
    //////////////////////////////////////////////////////////////*/

    /// Random steps, amounts, tokens and dishonest pools. Whatever happens: either nothing at all moved, or the
    /// recipient got the exact amount, no token lost more than was signed, and no approval survived.
    /// forge-config: default.fuzz.runs = 3000
    function testFuzz_whateverIsSigned(uint256 seed, uint256 r) public {
        _world(seed % 64);
        usdc.mint(address(account), 1_000e6);
        usdg.mint(address(account), 1_000e6);
        address[6] memory tokens =
            [address(plain), address(aapl), address(tsla), address(spy), address(usdc), address(usdg)];
        QuantumAccount.Conversion memory c = _pays(tokens[_pick(r, "token", 6)], 0, 0);
        uint256[6] memory allowed;
        c.steps = new QuantumAccount.Step[](_pick(r, "count", 5));
        for (uint256 i = 0; i < c.steps.length; ++i) {
            c.steps[i] = _randomStep(uint256(keccak256(abi.encode(r, i))));
            for (uint256 t = 0; t < 6; ++t) {
                if (tokens[t] == c.steps[i].tokenIn) allowed[t] += c.steps[i].amountIn;
            }
        }
        if (_pick(r, "keep", 3) == 0) c.to = address(account);
        c.amount = 1 + _pick(r, "amount", _unit(c.token) / 10);
        c.feeToken = tokens[_pick(r, "fee token", 6)];
        c.fee = _pick(r, "fee", _unit(c.feeToken) / 100);
        Market[4] memory pools = [aaplPool, tslaPool, spyPool, dollarPool];
        if (_pick(r, "honest", 4) == 0) {
            pools[_pick(r, "liar", 4)].set(Market.Trick(_pick(r, "trick", 6)));
        }

        uint256[6] memory held;
        for (uint256 t = 0; t < 6; ++t) {
            held[t] = ERC20(tokens[t]).balanceOf(address(account));
            if (tokens[t] == c.token && c.to != address(account)) allowed[t] += c.amount;
            if (tokens[t] == c.feeToken) allowed[t] += c.fee;
        }
        _sign(c);
        (bool ok,) = address(account).call(abi.encodeCall(QuantumAccount.convertAndPay, (c, pk, sig)));

        assertEq(account.nonce(), ok ? 1 : 0);
        assertEq(account.paid(c.paymentId), ok);
        assertEq(ERC20(c.token).balanceOf(shop), ok && c.to == shop ? c.amount : 0, "exactly what was signed");
        assertEq(ERC20(c.feeToken).balanceOf(feeTo), ok ? c.fee : 0);
        assertEq(plain.allowance(address(account), address(aapl)), 0);
        for (uint256 t = 0; t < 6; ++t) {
            uint256 left = ERC20(tokens[t]).balanceOf(address(account));
            if (ok) assertGe(left + allowed[t], held[t], "no token loses more than was signed");
            else assertEq(left, held[t]);
            if (ok && c.to == address(account) && tokens[t] == c.token) assertGe(left, held[t] + c.amount);
        }
    }

    function _randomStep(uint256 r) private view returns (QuantumAccount.Step memory s) {
        s.action = QuantumAccount.Action(_pick(r, "action", 4));
        if (uint8(s.action) < 2) {
            uint256 which = _pick(r, "pool", 4);
            address pool = [address(aaplPool), address(tslaPool), address(spyPool), address(dollarPool)][which];
            address stock = [address(aapl), address(tsla), address(spy), address(usdg)][which];
            address cash = which == 2 ? address(usdg) : address(usdc);
            (s.pool, s.tokenIn, s.tokenOut) = _pick(r, "side", 2) == 0 ? (pool, stock, cash) : (pool, cash, stock);
        } else {
            (s.tokenIn, s.tokenOut) = s.action == QuantumAccount.Action.Wrap
                ? (address(plain), address(aapl))
                : (address(aapl), address(plain));
        }
        s.amountIn = _pick(r, "all raised", 4) == 0 ? 0 : 1 + _pick(r, "in", _unit(s.tokenIn));
        s.amountOut = 1 + _pick(r, "out", _unit(s.tokenOut) / 1000);
    }

    /// @dev About $200 of anything.
    function _unit(address token) private view returns (uint256) {
        return token == address(usdc) || token == address(usdg) ? 200e6 : 1e18;
    }

    function _pick(uint256 r, string memory what, uint256 n) private pure returns (uint256) {
        return uint256(keccak256(abi.encode(r, what))) % n;
    }

    /*//////////////////////////////////////////////////////////////
                                 HELPERS
    //////////////////////////////////////////////////////////////*/

    /// @dev $60 to the shop from $20.30 of Apple and $40 of Tesla, with a $0.30 fee.
    function _twoSources() private view returns (QuantumAccount.Conversion memory c) {
        c = _pays(address(usdc), 60e6, 0.3e6);
        c.steps = _two(
            _step(QuantumAccount.Action.Buy, address(aaplPool), address(aapl), address(usdc), 0.102e18, 20.3e6),
            _step(QuantumAccount.Action.Buy, address(tslaPool), address(tsla), address(usdc), 0.101e18, 40e6)
        );
    }

    function _pays(address token, uint256 amount, uint256 fee)
        private
        view
        returns (QuantumAccount.Conversion memory c)
    {
        (c.token, c.to, c.amount) = (token, shop, amount);
        (c.feeToken, c.fee, c.feeTo) = (token, fee, feeTo);
        (c.paymentId, c.deadline) = ("1", vm.getBlockTimestamp() + 1 minutes);
    }

    function _keeps(address token, uint256 amount) private view returns (QuantumAccount.Conversion memory c) {
        c = _pays(token, amount, 0);
        c.to = address(account);
    }

    function _step(QuantumAccount.Action action, address pool, address tokenIn, address tokenOut, uint256 a, uint256 b)
        private
        pure
        returns (QuantumAccount.Step memory)
    {
        return QuantumAccount.Step(action, pool, tokenIn, tokenOut, a, b);
    }

    function _one(QuantumAccount.Step memory a) private pure returns (QuantumAccount.Step[] memory steps) {
        steps = new QuantumAccount.Step[](1);
        steps[0] = a;
    }

    function _two(QuantumAccount.Step memory a, QuantumAccount.Step memory b)
        private
        pure
        returns (QuantumAccount.Step[] memory steps)
    {
        steps = new QuantumAccount.Step[](2);
        (steps[0], steps[1]) = (a, b);
    }

    function _three(QuantumAccount.Step memory a, QuantumAccount.Step memory b, QuantumAccount.Step memory c)
        private
        pure
        returns (QuantumAccount.Step[] memory steps)
    {
        steps = new QuantumAccount.Step[](3);
        (steps[0], steps[1], steps[2]) = (a, b, c);
    }

    function _other(address a, uint256 by) private pure returns (address) {
        return address(uint160(a) ^ uint160(by));
    }

    function _run(QuantumAccount.Conversion memory c) private {
        _sign(c);
        vm.prank(relayer);
        account.convertAndPay(c, pk, sig);
    }

    /// @dev Signed correctly, and still refused, with nothing changed. An empty `err` accepts any reason.
    function _refused(QuantumAccount.Conversion memory c, bytes memory err) private {
        address[6] memory tokens =
            [address(plain), address(aapl), address(tsla), address(spy), address(usdc), address(usdg)];
        uint256[6] memory held;
        for (uint256 t = 0; t < 6; ++t) {
            held[t] = ERC20(tokens[t]).balanceOf(address(account));
        }
        uint256 nonce = account.nonce();
        bool paid = account.paid(c.paymentId);
        _sign(c);
        if (err.length == 0) vm.expectRevert();
        else vm.expectRevert(err);
        account.convertAndPay(c, pk, sig);
        for (uint256 t = 0; t < 6; ++t) {
            assertEq(ERC20(tokens[t]).balanceOf(address(account)), held[t]);
        }
        assertEq(account.nonce(), nonce);
        assertEq(account.paid(c.paymentId), paid);
    }

    function _sign(QuantumAccount.Conversion memory c) private {
        _signFor(address(account), c);
    }

    function _signFor(address a, QuantumAccount.Conversion memory c) private {
        vm.mockCall(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, _digest(a, c)), abi.encode(1));
    }

    function _expectConverted(bytes32 id, address tokenIn, address via, address tokenOut, uint256 a, uint256 b)
        private
    {
        vm.expectEmit(address(account));
        emit QuantumAccount.Converted(id, tokenIn, via, tokenOut, a, b);
    }

    function _count(bytes32 topic) private returns (uint256 n) {
        Vm.Log[] memory logs = vm.getRecordedLogs();
        for (uint256 i = 0; i < logs.length; ++i) {
            if (logs[i].topics[0] == topic) ++n;
        }
    }

    /// @dev Written out by hand, so that a mistake in the contract's own type strings can't hide.
    function _digest(address a, QuantumAccount.Conversion memory c) private view returns (bytes32) {
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("QuantumAccount"),
                keccak256("1"),
                block.chainid,
                a
            )
        );
        bytes memory step =
            "Step(uint8 action,address pool,address tokenIn,address tokenOut,uint256 amountIn,uint256 amountOut)";
        bytes memory all;
        for (uint256 i = 0; i < c.steps.length; ++i) {
            QuantumAccount.Step memory s = c.steps[i];
            all = bytes.concat(
                all,
                keccak256(
                    abi.encode(
                        keccak256(step), uint256(s.action), s.pool, s.tokenIn, s.tokenOut, s.amountIn, s.amountOut
                    )
                )
            );
        }
        bytes32 typeHash = keccak256(
            bytes.concat(
                "Conversion(Step[] steps,address token,address to,uint256 amount,address feeToken,uint256 fee,",
                "address feeTo,bytes32 paymentId,uint256 nonce,uint256 deadline)",
                step
            )
        );
        bytes memory head = abi.encode(typeHash, keccak256(all), c.token, c.to, c.amount, c.feeToken);
        bytes memory tail = abi.encode(c.fee, c.feeTo, c.paymentId, c.nonce, c.deadline);
        return keccak256(abi.encodePacked(hex"1901", domain, keccak256(bytes.concat(head, tail))));
    }
}
