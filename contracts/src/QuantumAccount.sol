// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {IUniswapV3Pool} from "./interfaces/IUniswapV3Pool.sol";
import {PQVerifier} from "./PQVerifier.sol";

/// @title QuantumAccount
/// @notice A self-custodial account on X Layer that only post-quantum signatures can move money from.
/// @dev - Everyday key: ML-DSA-65. Recovery key: SLH-DSA-SHA2-128s, which rests on different mathematics.
///      - Only hashes of the public keys are stored. A key is first revealed when it is first used.
///      - No ECDSA key has any authority here. Whoever sends the transaction (a relayer, or anyone) only delivers a
///        signed instruction and can change nothing in it.
///      - There is no owner, admin or upgrade path.
///      - One instruction runs at a time. Otherwise a dishonest pool could keep the stock it was sent, run the owner's
///        next signed sale, and pass that sale's cash off as its own payment.
contract QuantumAccount is ReentrancyGuardTransient {
    using SafeERC20 for IERC20;

    /// @param token     The ERC-20 to send, or address(0) for OKB.
    /// @param to        Who gets paid.
    /// @param amount    Exactly what `to` is sent, in the token's smallest unit.
    /// @param fee       Paid on top of `amount`, in the same token.
    /// @param feeTo     Who gets the fee. Signed, so a relayer cannot redirect it.
    /// @param paymentId Can be used once per account, so a payment request can't be paid twice by accident.
    /// @param nonce     Must equal the account's current nonce.
    /// @param deadline  Last second at which the payment is valid.
    struct Payment {
        address token;
        address to;
        uint256 amount;
        uint256 fee;
        address feeTo;
        bytes32 paymentId;
        uint256 nonce;
        uint256 deadline;
    }

    /// @param stock     The ERC-20 to sell.
    /// @param maxSold   The most of `stock` that may leave the account. This is the price protection.
    /// @param pool      The Uniswap v3 pool to sell in. It is not trusted: see `sellAndPay`.
    /// @param cash      The ERC-20 the pool pays, and that `to` and `feeTo` receive.
    /// @param to        Who gets paid. The account itself means "sell and keep the cash".
    /// @param amount    Exactly what `to` gets, in the smallest unit of `cash`.
    /// @param fee       Also raised by the sale, in `cash`.
    /// @param feeTo     Who gets the fee.
    /// @param paymentId Shared with `Payment`: one id is paid once, whichever way it is paid.
    /// @param nonce     Must equal the account's current nonce.
    /// @param deadline  Last second at which the sale is valid.
    struct Sale {
        address stock;
        uint256 maxSold;
        address pool;
        address cash;
        address to;
        uint256 amount;
        uint256 fee;
        address feeTo;
        bytes32 paymentId;
        uint256 nonce;
        uint256 deadline;
    }

    /// @dev Everything a step can do. None of them can send money to anyone but the pool or wrapper it trades with.
    enum Action {
        /// Sell exactly `amountIn` in `pool`, for at least `amountOut`. A pool that runs dry takes less; the rest stays.
        Sell,
        /// Buy exactly `amountOut` in `pool`, for at most `amountIn`.
        Buy,
        /// Turn exactly `amountIn` of a plain stock into `tokenOut`, its ERC-4626 wrapper.
        Wrap,
        /// Turn exactly `amountIn` of `tokenIn`, an ERC-4626 wrapper, into its plain stock.
        Unwrap
    }

    /// @param pool      The Uniswap v3 pool to trade in. Unused when wrapping or unwrapping.
    /// @param tokenIn   What the account gives.
    /// @param tokenOut  What the account gets.
    /// @param amountIn  See `Action`. Zero means everything this instruction has raised in `tokenIn` so far, less the fee
    ///                  if the fee is in that token. It never means what the account already held.
    /// @param amountOut See `Action`. The step is refused if the account gets less.
    struct Step {
        Action action;
        address pool;
        address tokenIn;
        address tokenOut;
        uint256 amountIn;
        uint256 amountOut;
    }

    /// @param steps     Carried out in order. If one fails, nothing happens.
    /// @param token     The ERC-20 that `to` receives.
    /// @param to        Who gets paid. The account itself means "keep it".
    /// @param amount    Exactly what `to` gets. When the account keeps it: the least it must gain, after the fee. `Paid`
    ///                  shows this amount; `Converted` shows what arrived.
    /// @param feeToken  The ERC-20 the fee is paid in: `token`, or for a swap the dollar in the middle.
    /// @param fee       Paid once for the whole instruction.
    /// @param feeTo     Who gets the fee.
    /// @param paymentId Shared with `Payment` and `Sale`.
    /// @param nonce     Must equal the account's current nonce.
    /// @param deadline  Last second at which the instruction is valid.
    struct Conversion {
        Step[] steps;
        address token;
        address to;
        uint256 amount;
        address feeToken;
        uint256 fee;
        address feeTo;
        bytes32 paymentId;
        uint256 nonce;
        uint256 deadline;
    }

    uint256 public constant RECOVERY_DELAY = 3 days;

    /// @dev Uniswap v3's price range, one step inside each end: no price limit, because `maxSold` is the limit.
    uint160 private constant MIN_SQRT_PRICE = 4295128740;
    uint160 private constant MAX_SQRT_PRICE = 1461446703485210103287273052203988822378723970341;

    bytes32 private constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant NAME_HASH = keccak256("QuantumAccount");
    bytes32 private constant VERSION_HASH = keccak256("1");
    bytes32 private constant PAYMENT_TYPEHASH = keccak256(
        "Payment(address token,address to,uint256 amount,uint256 fee,address feeTo,bytes32 paymentId,uint256 nonce,uint256 deadline)"
    );
    bytes32 private constant SALE_TYPEHASH = keccak256(
        "Sale(address stock,uint256 maxSold,address pool,address cash,address to,uint256 amount,uint256 fee,address feeTo,bytes32 paymentId,uint256 nonce,uint256 deadline)"
    );
    bytes32 private constant STEP_TYPEHASH = keccak256(
        "Step(uint8 action,address pool,address tokenIn,address tokenOut,uint256 amountIn,uint256 amountOut)"
    );
    bytes32 private constant CONVERSION_TYPEHASH = keccak256(
        "Conversion(Step[] steps,address token,address to,uint256 amount,address feeToken,uint256 fee,address feeTo,bytes32 paymentId,uint256 nonce,uint256 deadline)Step(uint8 action,address pool,address tokenIn,address tokenOut,uint256 amountIn,uint256 amountOut)"
    );
    bytes32 private constant SET_KEYS_TYPEHASH =
        keccak256("SetKeys(bytes32 signerHash,bytes32 recoveryHash,uint256 nonce,uint256 deadline)");
    bytes32 private constant CANCEL_RECOVERY_TYPEHASH = keccak256("CancelRecovery(uint256 nonce,uint256 deadline)");
    bytes32 private constant START_RECOVERY_TYPEHASH =
        keccak256("StartRecovery(bytes32 newSignerHash,uint256 recoveryNonce,uint256 deadline)");

    /// @notice keccak256 of the ML-DSA-65 public key that can spend.
    bytes32 public signerHash;
    /// @notice keccak256 of the SLH-DSA public key that can replace a lost signer. Zero means no recovery.
    bytes32 public recoveryHash;
    uint256 public nonce;
    uint256 public recoveryNonce;
    bytes32 public pendingSignerHash;
    /// @notice When the pending recovery can be completed. Zero means none is pending.
    uint256 public recoveryReadyAt;
    mapping(bytes32 paymentId => bool) public paid;

    /// @dev The trade being carried out, for the pool's callback. Cleared as soon as the pool has been paid once.
    address private transient _tradePool;
    address private transient _tradeToken;
    uint256 private transient _tradeMax;

    event Initialized(bytes32 signerHash, bytes32 recoveryHash);
    event Paid(
        bytes32 indexed paymentId,
        address indexed token,
        address indexed to,
        uint256 amount,
        uint256 fee,
        address feeTo,
        uint256 nonce
    );
    /// @notice Emitted with `Paid` when the money came from `sellAndPay`.
    event Sold(bytes32 indexed paymentId, address indexed stock, address indexed pool, uint256 sold);
    /// @notice Emitted for each step of `convertAndPay`, before its `Paid`. `via` is the pool or the wrapper.
    event Converted(
        bytes32 indexed paymentId,
        address indexed tokenIn,
        address indexed via,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOut
    );
    /// @notice Emitted with `Paid` when the fee is in another token. `Paid` then shows a fee of zero.
    event FeePaid(bytes32 indexed paymentId, address indexed token, address indexed to, uint256 amount);
    event KeysSet(bytes32 signerHash, bytes32 recoveryHash);
    event RecoveryStarted(bytes32 newSignerHash, uint256 readyAt);
    event RecoveryCancelled();

    error AlreadyInitialized();
    error InvalidKeyHash();
    error Expired();
    error WrongNonce(uint256 expected);
    error WrongKey();
    error BadSignature();
    error AlreadyPaid(bytes32 paymentId);
    error InvalidRecipient();
    error InvalidAmount();
    error OkbTransferFailed();
    error SameToken();
    error UnexpectedCallback();
    /// @dev A pool asked for more than the signed maximum.
    error TooMuchStock(uint256 asked, uint256 max);
    /// @dev A pool or wrapper gave less than was signed, or the account gained less.
    error TooLittleCash(uint256 received, uint256 needed);
    error NoRecoveryKey();
    error NoPendingRecovery();
    error RecoveryNotReady(uint256 readyAt);

    /// @dev Locks the implementation. Accounts are clones, initialised by the factory in the transaction that makes them.
    constructor() {
        signerHash = bytes32(type(uint256).max);
    }

    receive() external payable {}

    function initialize(bytes32 signerHash_, bytes32 recoveryHash_) external {
        if (signerHash != 0) revert AlreadyInitialized();
        if (signerHash_ == 0) revert InvalidKeyHash();
        signerHash = signerHash_;
        recoveryHash = recoveryHash_;
        emit Initialized(signerHash_, recoveryHash_);
    }

    /*//////////////////////////////////////////////////////////////
                              EVERYDAY KEY
    //////////////////////////////////////////////////////////////*/

    /// @notice Carries out a payment signed by the account's ML-DSA-65 key. Anyone may submit it.
    function pay(Payment calldata p, bytes calldata publicKey, bytes calldata signature) external nonReentrant {
        _useSigner(hashPayment(p), p.nonce, p.deadline, publicKey, signature);
        if (p.amount == 0) revert InvalidAmount();
        if (p.to == address(0) || p.to == address(this) || p.to == p.token) revert InvalidRecipient();
        _checkFee(p.token, p.fee, p.feeTo);
        _usePaymentId(p.paymentId);

        emit Paid(p.paymentId, p.token, p.to, p.amount, p.fee, p.feeTo, p.nonce);
        _send(p.token, p.to, p.amount);
        if (p.fee != 0) _send(p.token, p.feeTo, p.fee);
    }

    /// @notice Sells just enough stock to pay an exact amount of cash, in one signed step. Anyone may submit it.
    /// @dev The pool is a signed address, not a trusted one. Whatever it does, it can take at most `maxSold` of `stock`,
    ///      once, and the whole transaction reverts unless the account's cash grew by `amount + fee`. So cash the account
    ///      already held never pays for a sale, and there is no allowance for anyone to abuse.
    function sellAndPay(Sale calldata s, bytes calldata publicKey, bytes calldata signature) external nonReentrant {
        _useSigner(hashSale(s), s.nonce, s.deadline, publicKey, signature);
        if (s.amount == 0 || s.maxSold == 0) revert InvalidAmount();
        if (s.stock == s.cash) revert SameToken();
        if (s.to == address(0) || s.to == s.stock || s.to == s.cash) revert InvalidRecipient();
        _checkFee(s.cash, s.fee, s.feeTo);
        _usePaymentId(s.paymentId);

        (uint256 sold,) = _trade(Action.Buy, s.pool, s.stock, s.cash, s.maxSold, s.amount + s.fee);

        emit Sold(s.paymentId, s.stock, s.pool, sold);
        emit Paid(s.paymentId, s.cash, s.to, s.amount, s.fee, s.feeTo, s.nonce);
        if (s.to != address(this)) _send(s.cash, s.to, s.amount);
        if (s.fee != 0) _send(s.cash, s.feeTo, s.fee);
    }

    /// @notice Wraps, unwraps and trades as signed, then makes one payment. Anyone may submit it. This is how the account
    ///         swaps one stock for another, pays from several stocks at once, and spends plain stocks.
    /// @dev No pool, wrapper or token in a step is trusted. A step can cost at most its `amountIn`, and the whole
    ///      transaction reverts unless the account's balance of `tokenOut` grew by `amountOut`. A balance can't say who
    ///      paid: a dishonest pool could pass off someone else's payment to this account as its own. Wallets must only
    ///      offer pools they know.
    function convertAndPay(Conversion calldata c, bytes calldata publicKey, bytes calldata signature)
        external
        nonReentrant
    {
        _useSigner(hashConversion(c), c.nonce, c.deadline, publicKey, signature);
        if (c.amount == 0) revert InvalidAmount();
        if (c.to == address(0) || c.to == c.token) revert InvalidRecipient();
        _checkFee(c.feeToken, c.fee, c.feeTo);
        _usePaymentId(c.paymentId);

        bool keep = c.to == address(this);
        uint256 held = keep ? _balance(c.token) : 0;
        _runSteps(c);
        if (keep) {
            uint256 gained = _raised(c, c.token, held);
            if (gained < c.amount) revert TooLittleCash(gained, c.amount);
        }

        bool sameToken = c.feeToken == c.token;
        emit Paid(c.paymentId, c.token, c.to, c.amount, sameToken ? c.fee : 0, c.feeTo, c.nonce);
        if (!keep) _send(c.token, c.to, c.amount);
        if (c.fee != 0) {
            if (!sameToken) emit FeePaid(c.paymentId, c.feeToken, c.feeTo, c.fee);
            _send(c.feeToken, c.feeTo, c.fee);
        }
    }

    /// @notice Pays the pool for the trade in progress. Only that pool can call it, and only once per trade.
    function uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata) external {
        if (msg.sender != _tradePool) revert UnexpectedCallback();
        (address token, uint256 max) = (_tradeToken, _tradeMax);
        _clearTrade();
        uint256 owed = SafeCast.toUint256(amount0Delta > 0 ? amount0Delta : amount1Delta);
        if (owed > max) revert TooMuchStock(owed, max);
        IERC20(token).safeTransfer(msg.sender, owed);
    }

    /// @notice Replaces the keys. Also clears a pending recovery, so an owner can lock out a stolen recovery key.
    function setKeys(
        bytes32 newSignerHash,
        bytes32 newRecoveryHash,
        uint256 nonce_,
        uint256 deadline,
        bytes calldata publicKey,
        bytes calldata signature
    ) external nonReentrant {
        bytes32 digest = _digest(
            keccak256(abi.encode(SET_KEYS_TYPEHASH, newSignerHash, newRecoveryHash, nonce_, deadline))
        );
        _useSigner(digest, nonce_, deadline, publicKey, signature);
        if (newSignerHash == 0) revert InvalidKeyHash();
        signerHash = newSignerHash;
        recoveryHash = newRecoveryHash;
        _clearRecovery();
        emit KeysSet(newSignerHash, newRecoveryHash);
    }

    /// @notice Stops a recovery the owner did not ask for.
    function cancelRecovery(uint256 nonce_, uint256 deadline, bytes calldata publicKey, bytes calldata signature)
        external
        nonReentrant
    {
        if (recoveryReadyAt == 0) revert NoPendingRecovery();
        bytes32 digest = _digest(keccak256(abi.encode(CANCEL_RECOVERY_TYPEHASH, nonce_, deadline)));
        _useSigner(digest, nonce_, deadline, publicKey, signature);
        _clearRecovery();
        emit RecoveryCancelled();
    }

    /*//////////////////////////////////////////////////////////////
                                RECOVERY
    //////////////////////////////////////////////////////////////*/

    /// @notice Starts replacing a lost everyday key, signed by the SLH-DSA recovery key. It takes effect after a delay.
    function startRecovery(
        bytes32 newSignerHash,
        uint256 recoveryNonce_,
        uint256 deadline,
        bytes calldata publicKey,
        bytes calldata signature
    ) external nonReentrant {
        if (block.timestamp > deadline) revert Expired();
        if (recoveryNonce_ != recoveryNonce) revert WrongNonce(recoveryNonce);
        if (newSignerHash == 0) revert InvalidKeyHash();
        if (recoveryHash == 0) revert NoRecoveryKey();
        if (keccak256(publicKey) != recoveryHash) revert WrongKey();
        bytes32 digest =
            _digest(keccak256(abi.encode(START_RECOVERY_TYPEHASH, newSignerHash, recoveryNonce_, deadline)));
        if (!PQVerifier.verifySlhDsa(publicKey, digest, signature)) revert BadSignature();

        ++recoveryNonce;
        pendingSignerHash = newSignerHash;
        recoveryReadyAt = block.timestamp + RECOVERY_DELAY;
        emit RecoveryStarted(newSignerHash, recoveryReadyAt);
    }

    /// @notice Completes a recovery once its delay has passed. Anyone may call it.
    function finishRecovery() external nonReentrant {
        uint256 readyAt = recoveryReadyAt;
        if (readyAt == 0) revert NoPendingRecovery();
        if (block.timestamp < readyAt) revert RecoveryNotReady(readyAt);
        signerHash = pendingSignerHash;
        // Anything the old key signed but nobody submitted dies with it.
        ++nonce;
        _clearRecovery();
        emit KeysSet(signerHash, recoveryHash);
    }

    /*//////////////////////////////////////////////////////////////
                                 VIEWS
    //////////////////////////////////////////////////////////////*/

    /// @notice The EIP-712 digest the everyday key signs for a payment.
    function hashPayment(Payment calldata p) public view returns (bytes32) {
        return _digest(
            keccak256(
                abi.encode(PAYMENT_TYPEHASH, p.token, p.to, p.amount, p.fee, p.feeTo, p.paymentId, p.nonce, p.deadline)
            )
        );
    }

    /// @notice The EIP-712 digest the everyday key signs for a sale.
    function hashSale(Sale calldata s) public view returns (bytes32) {
        // Every field is one word, so encoding the struct is the same as encoding its fields in order.
        return _digest(keccak256(abi.encode(SALE_TYPEHASH, s)));
    }

    /// @notice The EIP-712 digest the everyday key signs for a conversion.
    function hashConversion(Conversion calldata c) public view returns (bytes32) {
        bytes32[] memory steps = new bytes32[](c.steps.length);
        for (uint256 i = 0; i < steps.length; ++i) {
            steps[i] = keccak256(abi.encode(STEP_TYPEHASH, c.steps[i]));
        }
        return _digest(
            keccak256(
                abi.encode(
                    CONVERSION_TYPEHASH,
                    keccak256(abi.encodePacked(steps)),
                    c.token,
                    c.to,
                    c.amount,
                    c.feeToken,
                    c.fee,
                    c.feeTo,
                    c.paymentId,
                    c.nonce,
                    c.deadline
                )
            )
        );
    }

    function domainSeparator() public view returns (bytes32) {
        return keccak256(abi.encode(DOMAIN_TYPEHASH, NAME_HASH, VERSION_HASH, block.chainid, address(this)));
    }

    /*//////////////////////////////////////////////////////////////
                                INTERNAL
    //////////////////////////////////////////////////////////////*/

    function _digest(bytes32 structHash) private view returns (bytes32) {
        return keccak256(abi.encodePacked(hex"1901", domainSeparator(), structHash));
    }

    /// @dev Checks the everyday key's signature and uses up the nonce before anything else happens.
    function _useSigner(
        bytes32 digest,
        uint256 nonce_,
        uint256 deadline,
        bytes calldata publicKey,
        bytes calldata signature
    ) private {
        if (block.timestamp > deadline) revert Expired();
        if (nonce_ != nonce) revert WrongNonce(nonce);
        if (keccak256(publicKey) != signerHash) revert WrongKey();
        if (!PQVerifier.verifyMlDsa(publicKey, digest, signature)) revert BadSignature();
        ++nonce;
    }

    function _usePaymentId(bytes32 paymentId) private {
        if (paid[paymentId]) revert AlreadyPaid(paymentId);
        paid[paymentId] = true;
    }

    function _checkFee(address token, uint256 fee, address feeTo) private view {
        if (fee != 0 && (feeTo == address(0) || feeTo == address(this) || feeTo == token)) revert InvalidRecipient();
    }

    function _runSteps(Conversion calldata c) private {
        uint256 count = c.steps.length;
        // What the account held at the start, so that "everything raised so far" leaves it alone.
        uint256[] memory held = new uint256[](count);
        for (uint256 i = 0; i < count; ++i) {
            if (c.steps[i].amountIn == 0) held[i] = _balance(c.steps[i].tokenIn);
        }
        for (uint256 i = 0; i < count; ++i) {
            Step calldata s = c.steps[i];
            uint256 amountIn = s.amountIn == 0 ? _raised(c, s.tokenIn, held[i]) : s.amountIn;
            if (amountIn == 0 || s.amountOut == 0) revert InvalidAmount();
            if (s.tokenIn == s.tokenOut) revert SameToken();
            (uint256 spent, uint256 received) = _trade(s.action, s.pool, s.tokenIn, s.tokenOut, amountIn, s.amountOut);
            address via = s.action == Action.Wrap ? s.tokenOut : s.action == Action.Unwrap ? s.tokenIn : s.pool;
            emit Converted(c.paymentId, s.tokenIn, via, s.tokenOut, spent, received);
        }
    }

    /// @dev How much more of `token` the account has than it `held`, with the fee set aside if it is in `token`.
    function _raised(Conversion calldata c, address token, uint256 held) private view returns (uint256) {
        uint256 aside = token == c.feeToken ? held + c.fee : held;
        uint256 balance = _balance(token);
        return balance > aside ? balance - aside : 0;
    }

    /// @dev Carries out one step and checks both sides by balance, not by what the pool or wrapper reports.
    ///      `amountIn` bounds what can leave: a pool is paid by the callback, a wrapper by an exact approval that is
    ///      withdrawn at once, and unwrapping only burns the wrapper's own token.
    function _trade(Action action, address pool, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut)
        private
        returns (uint256 spent, uint256 received)
    {
        (uint256 inBefore, uint256 outBefore) = (_balance(tokenIn), _balance(tokenOut));
        if (action == Action.Wrap) {
            IERC20(tokenIn).forceApprove(tokenOut, amountIn);
            IERC4626(tokenOut).deposit(amountIn, address(this));
            IERC20(tokenIn).forceApprove(tokenOut, 0);
        } else if (action == Action.Unwrap) {
            IERC4626(tokenIn).redeem(amountIn, address(this), address(this));
        } else {
            (_tradePool, _tradeToken, _tradeMax) = (pool, tokenIn, amountIn);
            bool zeroForOne = tokenIn < tokenOut;
            IUniswapV3Pool(pool)
                .swap(
                    address(this),
                    zeroForOne,
                    action == Action.Sell ? SafeCast.toInt256(amountIn) : -SafeCast.toInt256(amountOut),
                    zeroForOne ? MIN_SQRT_PRICE : MAX_SQRT_PRICE,
                    ""
                );
            _clearTrade();
        }
        received = _balance(tokenOut) - outBefore;
        if (received < amountOut) revert TooLittleCash(received, amountOut);
        spent = inBefore - _balance(tokenIn);
    }

    function _balance(address token) private view returns (uint256) {
        return IERC20(token).balanceOf(address(this));
    }

    function _clearTrade() private {
        (_tradePool, _tradeToken, _tradeMax) = (address(0), address(0), 0);
    }

    function _clearRecovery() private {
        delete pendingSignerHash;
        delete recoveryReadyAt;
    }

    function _send(address token, address to, uint256 amount) private {
        if (token == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert OkbTransferFailed();
        } else {
            IERC20(token).safeTransfer(to, amount);
        }
    }
}
