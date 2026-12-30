// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {QuantumAccount} from "../src/QuantumAccount.sol";
import {QuantumAccountFactory} from "../src/QuantumAccountFactory.sol";
import {PQVerifier} from "../src/PQVerifier.sol";

contract Coin is ERC20 {
    uint8 private immutable _dec;

    constructor(string memory symbol_, uint8 dec) ERC20(symbol_, symbol_) {
        _dec = dec;
    }

    function decimals() public view override returns (uint8) {
        return _dec;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// @dev Sells cash for stock at a fixed price the way a Uniswap v3 pool does, and can misbehave in the ways that matter.
contract Pool {
    enum Mode {
        Honest,
        CallTwice,
        PayShort,
        SkipCallback,
        Reenter
    }

    Coin private immutable stock;
    Coin private immutable cash;
    uint256 public price = 200e6; // cash per whole stock
    Mode public mode;
    bytes public next;
    bool public reentryOk;

    constructor(Coin stock_, Coin cash_) {
        (stock, cash) = (stock_, cash_);
    }

    function set(Mode mode_, uint256 price_) external {
        (mode, price) = (mode_, price_);
    }

    function arm(bytes calldata next_) external {
        (mode, next) = (Mode.Reenter, next_);
    }

    function swap(address to, bool zeroForOne, int256 specified, uint160, bytes calldata)
        external
        returns (int256, int256)
    {
        require(zeroForOne == (address(stock) < address(cash)), "wrong direction");
        require(specified < 0, "not exact output");
        uint256 out = uint256(-specified);
        uint256 owed = (out * 1e18 + price - 1) / price;
        cash.transfer(to, mode == Mode.PayShort ? out - 1 : out);
        if (mode == Mode.Reenter) (reentryOk,) = msg.sender.call(next);
        if (mode != Mode.SkipCallback) _collect(zeroForOne, owed, out);
        if (mode == Mode.CallTwice) _collect(zeroForOne, owed, out);
        return (0, 0);
    }

    function _collect(bool zeroForOne, uint256 owed, uint256 out) private {
        (int256 a, int256 b) = zeroForOne ? (int256(owed), -int256(out)) : (-int256(out), int256(owed));
        QuantumAccount(payable(msg.sender)).uniswapV3SwapCallback(a, b, "");
    }
}

/// @notice Selling stock to pay an exact amount of cash. Signatures are stand-ins, as in QuantumAccount.t.sol; real
///         signatures and X Layer's real pools are used by `npm run test:live`.
contract SellAndPayTest is Test {
    QuantumAccountFactory private factory;
    QuantumAccount private account;
    Coin private stock;
    Coin private cash;
    Pool private pool;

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
        _market(false);
    }

    /// @dev Pools order their two tokens by address, so every sale is tested in both directions.
    function _market(bool cashFirst) private {
        do {
            stock = new Coin("wAAPLx", 18);
            cash = new Coin("USDC", 6);
        } while ((address(cash) < address(stock)) != cashFirst);
        pool = new Pool(stock, cash);
        stock.mint(address(account), 10e18);
        cash.mint(address(pool), 1_000_000e6);
    }

    /*//////////////////////////////////////////////////////////////
                                 SELLING
    //////////////////////////////////////////////////////////////*/

    function test_sellsJustEnoughAndPaysExactly() public {
        for (uint256 i = 0; i < 2; ++i) {
            _market(i == 1);
            QuantumAccount.Sale memory s = _sale();
            (s.nonce, s.paymentId) = (i, bytes32(i + 1));
            _sign(s);
            vm.expectEmit(address(account));
            emit QuantumAccount.Sold(s.paymentId, address(stock), address(pool), 0.1206e18);
            vm.expectEmit(address(account));
            emit QuantumAccount.Paid(s.paymentId, address(cash), shop, 24e6, 0.12e6, feeTo, i);
            vm.prank(relayer);
            account.sellAndPay(s, pk, sig);
            assertEq(cash.balanceOf(shop), 24e6, "the shop gets exactly what was signed");
            assertEq(cash.balanceOf(feeTo), 0.12e6);
            assertEq(cash.balanceOf(address(account)), 0);
            assertEq(stock.balanceOf(address(account)), 10e18 - 0.1206e18, "you keep the rest");
        }
    }

    function testFuzz_neverSellsMoreThanSigned(uint256 amount, uint256 price, uint256 maxSold) public {
        amount = bound(amount, 1, 1_000e6);
        price = bound(price, 1e6, 5_000e6);
        maxSold = bound(maxSold, 1, 10e18);
        pool.set(Pool.Mode.Honest, price);
        QuantumAccount.Sale memory s = _sale();
        (s.amount, s.maxSold) = (amount, maxSold);
        _sign(s);
        (bool ok,) = address(account).call(abi.encodeCall(QuantumAccount.sellAndPay, (s, pk, sig)));
        uint256 sold = 10e18 - stock.balanceOf(address(account));
        assertLe(sold, maxSold);
        assertEq(cash.balanceOf(shop), ok ? amount : 0);
        if (!ok) assertEq(sold, 0);
    }

    function test_sellingToYourselfKeepsTheCash() public {
        QuantumAccount.Sale memory s = _sale();
        s.to = address(account);
        _sign(s);
        account.sellAndPay(s, pk, sig);
        assertEq(cash.balanceOf(address(account)), 24e6);
        assertEq(cash.balanceOf(feeTo), 0.12e6);
    }

    function test_canBePaidInStockThenSellInTheFirstTransaction() public {
        address predicted = factory.accountAddress(keccak256(pk), bytes32(uint256(1)));
        stock.mint(predicted, 1e18);
        QuantumAccount.Sale memory s = _sale();
        _signFor(predicted, s);
        factory.createAndSell(keccak256(pk), bytes32(uint256(1)), s, pk, sig);
        assertEq(cash.balanceOf(shop), 24e6);
    }

    /*//////////////////////////////////////////////////////////////
                           PRICE AND BAD POOLS
    //////////////////////////////////////////////////////////////*/

    function test_aWorsePriceThanSignedSellsNothing() public {
        pool.set(Pool.Mode.Honest, 150e6);
        QuantumAccount.Sale memory s = _sale();
        _expectRevert(s, abi.encodeWithSelector(QuantumAccount.TooMuchStock.selector, 0.1608e18, s.maxSold));
        assertEq(stock.balanceOf(address(account)), 10e18);
        assertEq(account.nonce(), 0);
        assertFalse(account.paid(s.paymentId));
    }

    function test_aPoolCannotCollectTwice() public {
        pool.set(Pool.Mode.CallTwice, 200e6);
        _expectRevert(_sale(), abi.encodeWithSelector(QuantumAccount.UnexpectedCallback.selector));
    }

    /// The missing cash must not be topped up from what the account already holds.
    function test_aPoolThatPaysShortIsRefusedEvenIfTheAccountHasCash() public {
        cash.mint(address(account), 500e6);
        pool.set(Pool.Mode.PayShort, 200e6);
        _expectRevert(_sale(), abi.encodeWithSelector(QuantumAccount.TooLittleCash.selector, 24.12e6 - 1, 24.12e6));
        assertEq(cash.balanceOf(address(account)), 500e6);
    }

    function test_nobodyElseCanCallTheCallback() public {
        vm.prank(address(pool));
        vm.expectRevert(QuantumAccount.UnexpectedCallback.selector);
        account.uniswapV3SwapCallback(1e18, -1, "");
        // Not even the pool again, in the same transaction, once a sale is over.
        QuantumAccount.Sale memory s = _sale();
        pool.set(Pool.Mode.SkipCallback, 200e6);
        _sign(s);
        account.sellAndPay(s, pk, sig);
        vm.prank(address(pool));
        vm.expectRevert(QuantumAccount.UnexpectedCallback.selector);
        account.uniswapV3SwapCallback(1e18, -1, "");
    }

    /// A pool that runs the owner's next signed payment mid-sale must not get the sale's cash counted twice.
    function test_reenteringWithAnotherSignedPaymentCannotTakeCash() public {
        cash.mint(address(account), 50e6);
        QuantumAccount.Payment memory p = QuantumAccount.Payment({
            token: address(cash),
            to: relayer,
            amount: 50e6,
            fee: 0,
            feeTo: address(0),
            paymentId: keccak256("next"),
            nonce: 1,
            deadline: vm.getBlockTimestamp() + 1 hours
        });
        vm.mockCall(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, account.hashPayment(p)), abi.encode(1));
        pool.arm(abi.encodeCall(QuantumAccount.pay, (p, pk, sig)));
        QuantumAccount.Sale memory s = _sale();
        _sign(s);
        vm.expectRevert(stdArithmetic());
        account.sellAndPay(s, pk, sig);
        assertEq(cash.balanceOf(relayer), 0);
    }

    /*//////////////////////////////////////////////////////////////
                             WHAT IS SIGNED
    //////////////////////////////////////////////////////////////*/

    function testFuzz_noFieldCanBeChanged(uint8 field, uint256 by) public {
        QuantumAccount.Sale memory s = _sale();
        _sign(s);
        by = bound(by, 1, 1e18);
        field = uint8(bound(field, 0, 9));
        if (field == 0) s.stock = address(uint160(s.stock) ^ uint160(by));
        if (field == 1) s.maxSold += by;
        if (field == 2) s.pool = address(uint160(s.pool) ^ uint160(by));
        if (field == 3) s.cash = address(uint160(s.cash) ^ uint160(by));
        if (field == 4) s.to = address(uint160(s.to) ^ uint160(by));
        if (field == 5) s.amount += by;
        if (field == 6) s.fee += by;
        if (field == 7) s.feeTo = address(uint160(s.feeTo) ^ uint160(by));
        if (field == 8) s.paymentId = bytes32(uint256(s.paymentId) ^ by);
        if (field == 9) s.deadline += by;
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.sellAndPay(s, pk, sig);
    }

    /// The digest is EIP-712's, field by field, as wallets and packages/shared compute it.
    function test_digestIsEip712() public view {
        assertEq(account.hashSale(_sale()), _digest(address(account), _sale()));
    }

    function test_aSaleRunsOnceAndSharesPaymentIdsWithPay() public {
        QuantumAccount.Sale memory s = _sale();
        _sign(s);
        account.sellAndPay(s, pk, sig);
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.WrongNonce.selector, 1));
        account.sellAndPay(s, pk, sig);
        QuantumAccount.Payment memory p = QuantumAccount.Payment({
            token: address(stock),
            to: shop,
            amount: 1,
            fee: 0,
            feeTo: address(0),
            paymentId: s.paymentId,
            nonce: 1,
            deadline: s.deadline
        });
        vm.mockCall(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, account.hashPayment(p)), abi.encode(1));
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.AlreadyPaid.selector, s.paymentId));
        account.pay(p, pk, sig);
    }

    function test_expiry() public {
        QuantumAccount.Sale memory s = _sale();
        _sign(s);
        vm.warp(s.deadline + 1);
        vm.expectRevert(QuantumAccount.Expired.selector);
        account.sellAndPay(s, pk, sig);
    }

    function test_badInputs() public {
        QuantumAccount.Sale memory s = _sale();
        s.amount = 0;
        _expectRevert(s, abi.encodeWithSelector(QuantumAccount.InvalidAmount.selector));
        s = _sale();
        s.maxSold = 0;
        _expectRevert(s, abi.encodeWithSelector(QuantumAccount.InvalidAmount.selector));
        s = _sale();
        s.cash = s.stock;
        _expectRevert(s, abi.encodeWithSelector(QuantumAccount.SameToken.selector));
        address[3] memory bad = [address(0), address(stock), address(cash)];
        for (uint256 i = 0; i < 3; ++i) {
            s = _sale();
            s.to = bad[i];
            _expectRevert(s, abi.encodeWithSelector(QuantumAccount.InvalidRecipient.selector));
        }
        s = _sale();
        s.feeTo = address(0);
        _expectRevert(s, abi.encodeWithSelector(QuantumAccount.InvalidRecipient.selector));
        s = _sale();
        s.pool = makeAddr("not a pool");
        _sign(s);
        vm.expectRevert();
        account.sellAndPay(s, pk, sig);
    }

    /*//////////////////////////////////////////////////////////////
                                 HELPERS
    //////////////////////////////////////////////////////////////*/

    /// @dev $24.00 to the shop plus a 0.5% fee, at $200 a share: 0.1206 shares, with 1% of room.
    function _sale() private view returns (QuantumAccount.Sale memory) {
        return QuantumAccount.Sale({
            stock: address(stock),
            maxSold: 0.121806e18,
            pool: address(pool),
            cash: address(cash),
            to: shop,
            amount: 24e6,
            fee: 0.12e6,
            feeTo: feeTo,
            paymentId: keccak256("order 1"),
            nonce: 0,
            deadline: vm.getBlockTimestamp() + 1 minutes
        });
    }

    function _sign(QuantumAccount.Sale memory s) private {
        _signFor(address(account), s);
    }

    function _signFor(address a, QuantumAccount.Sale memory s) private {
        vm.mockCall(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, _digest(a, s)), abi.encode(1));
    }

    function _expectRevert(QuantumAccount.Sale memory s, bytes memory err) private {
        _sign(s);
        vm.expectRevert(err);
        account.sellAndPay(s, pk, sig);
    }

    function _digest(address a, QuantumAccount.Sale memory s) private view returns (bytes32) {
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("QuantumAccount"),
                keccak256("1"),
                block.chainid,
                a
            )
        );
        bytes memory head = abi.encode(
            keccak256(
                "Sale(address stock,uint256 maxSold,address pool,address cash,address to,uint256 amount,uint256 fee,address feeTo,bytes32 paymentId,uint256 nonce,uint256 deadline)"
            ),
            s.stock,
            s.maxSold,
            s.pool,
            s.cash,
            s.to
        );
        bytes memory tail = abi.encode(s.amount, s.fee, s.feeTo, s.paymentId, s.nonce, s.deadline);
        return keccak256(abi.encodePacked(hex"1901", domain, keccak256(bytes.concat(head, tail))));
    }

    function stdArithmetic() private pure returns (bytes memory) {
        return abi.encodeWithSignature("Panic(uint256)", 0x11);
    }
}
