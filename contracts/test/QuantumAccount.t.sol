// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {QuantumAccount} from "../src/QuantumAccount.sol";
import {QuantumAccountFactory} from "../src/QuantumAccountFactory.sol";
import {PQVerifier} from "../src/PQVerifier.sol";

contract Token is ERC20("Token", "TKN") {
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// @dev Tries to submit a second signed payment while it is being paid by the first.
contract Reenterer {
    bytes private next;

    function arm(bytes calldata next_) external {
        next = next_;
    }

    receive() external payable {
        if (next.length != 0) {
            bytes memory data = next;
            delete next;
            (bool ok,) = msg.sender.call(data);
            ok;
        }
    }
}

/// @notice Unit tests of the account's rules. Foundry has no X Layer precompiles, so a stand-in answers "invalid" to
///         everything except the exact inputs a test marks as signed. Real signatures are checked by `npm run test:live`.
contract QuantumAccountTest is Test {
    bytes private constant ANSWER_ZERO = hex"60005f5260205ff3";

    QuantumAccountFactory private factory;
    QuantumAccount private account;
    Token private token;

    address private shop = makeAddr("shop");
    address private feeTo = makeAddr("fees");
    address private relayer = makeAddr("relayer");

    bytes private pk = _bytes("signer", 1952);
    bytes private newPk = _bytes("new signer", 1952);
    bytes private recPk = _bytes("recovery", 32);
    bytes private sig = _bytes("signature", 3309);
    bytes private recSig = _bytes("recovery signature", 7856);

    function setUp() public {
        vm.chainId(196);
        vm.warp(1_800_000_000);
        vm.etch(PQVerifier.ML_DSA_65, ANSWER_ZERO);
        vm.etch(PQVerifier.SLH_DSA_SHA2_128S, ANSWER_ZERO);
        factory = new QuantumAccountFactory();
        account = QuantumAccount(payable(factory.createAccount(keccak256(pk), keccak256(recPk))));
        token = new Token();
        token.mint(address(account), 1000e18);
        vm.deal(address(account), 10 ether);
    }

    /*//////////////////////////////////////////////////////////////
                                PAYMENTS
    //////////////////////////////////////////////////////////////*/

    function test_anyoneCanSubmitASignedPayment() public {
        QuantumAccount.Payment memory p = _payment();
        _signPayment(p);
        vm.prank(relayer);
        account.pay(p, pk, sig);
        assertEq(token.balanceOf(shop), 100e18);
        assertEq(token.balanceOf(feeTo), 0.5e18);
        assertEq(token.balanceOf(address(account)), 899.5e18);
        assertEq(account.nonce(), 1);
        assertTrue(account.paid(p.paymentId));
    }

    function test_paysOkb() public {
        QuantumAccount.Payment memory p = _payment();
        (p.token, p.amount, p.fee) = (address(0), 1 ether, 0.005 ether);
        _signPayment(p);
        account.pay(p, pk, sig);
        assertEq(shop.balance, 1 ether);
        assertEq(feeTo.balance, 0.005 ether);
    }

    /// Changing any single field after signing must fail.
    function testFuzz_noFieldCanBeChanged(uint8 field, uint256 by) public {
        QuantumAccount.Payment memory p = _payment();
        _signPayment(p);
        by = bound(by, 1, 1e18);
        field = uint8(bound(field, 0, 6));
        if (field == 0) p.token = address(uint160(p.token) + uint160(by));
        if (field == 1) p.to = address(uint160(p.to) ^ uint160(by));
        if (field == 2) p.amount += by;
        if (field == 3) p.fee += by;
        if (field == 4) p.feeTo = address(uint160(p.feeTo) ^ uint160(by));
        if (field == 5) p.paymentId = bytes32(uint256(p.paymentId) ^ by);
        if (field == 6) p.deadline += by;
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.pay(p, pk, sig);
    }

    function test_aPaymentRunsOnce() public {
        QuantumAccount.Payment memory p = _payment();
        _signPayment(p);
        account.pay(p, pk, sig);
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.WrongNonce.selector, 1));
        account.pay(p, pk, sig);
    }

    function test_aPaymentIdIsPaidOnceEvenIfSignedAgain() public {
        QuantumAccount.Payment memory p = _payment();
        _signPayment(p);
        account.pay(p, pk, sig);
        p.nonce = 1;
        _signPayment(p);
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.AlreadyPaid.selector, p.paymentId));
        account.pay(p, pk, sig);
    }

    function test_expiry() public {
        QuantumAccount.Payment memory p = _payment();
        _signPayment(p);
        vm.warp(p.deadline + 1);
        vm.expectRevert(QuantumAccount.Expired.selector);
        account.pay(p, pk, sig);
        vm.warp(p.deadline);
        account.pay(p, pk, sig);
    }

    function test_anotherKeyCannotPay() public {
        QuantumAccount.Payment memory p = _payment();
        _accept(PQVerifier.ML_DSA_65, abi.encodePacked(newPk, sig, account.hashPayment(p)));
        vm.expectRevert(QuantumAccount.WrongKey.selector);
        account.pay(p, newPk, sig);
    }

    function test_wrongLengthSignatureIsRefused() public {
        QuantumAccount.Payment memory p = _payment();
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.pay(p, pk, abi.encodePacked(sig, hex"00"));
    }

    /// A chain without the verifiers answers calls to them with success and no data. That must not count as valid.
    function test_failsClosedWithoutTheVerifiers() public {
        vm.etch(PQVerifier.ML_DSA_65, "");
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.pay(_payment(), pk, sig);
    }

    function test_onlyExactlyOneCountsAsValid() public {
        QuantumAccount.Payment memory p = _payment();
        bytes memory input = abi.encodePacked(pk, sig, account.hashPayment(p));
        vm.mockCall(PQVerifier.ML_DSA_65, input, abi.encode(2));
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.pay(p, pk, sig);
        vm.mockCall(PQVerifier.ML_DSA_65, input, abi.encode(1, 0));
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.pay(p, pk, sig);
    }

    function test_badRecipientsAndAmounts() public {
        QuantumAccount.Payment memory p = _payment();
        p.to = address(token);
        _expectPayRevert(p, QuantumAccount.InvalidRecipient.selector);
        p.to = address(account);
        _expectPayRevert(p, QuantumAccount.InvalidRecipient.selector);
        p.to = address(0);
        _expectPayRevert(p, QuantumAccount.InvalidRecipient.selector);
        p = _payment();
        p.feeTo = address(0);
        _expectPayRevert(p, QuantumAccount.InvalidRecipient.selector);
        p = _payment();
        p.amount = 0;
        _expectPayRevert(p, QuantumAccount.InvalidAmount.selector);
    }

    function test_aFailedTransferUndoesEverything() public {
        QuantumAccount.Payment memory p = _payment();
        p.amount = 5000e18;
        _signPayment(p);
        vm.expectRevert();
        account.pay(p, pk, sig);
        assertEq(account.nonce(), 0);
        assertFalse(account.paid(p.paymentId));
    }

    function test_reentryCannotRepeatAPayment() public {
        Reenterer r = new Reenterer();
        QuantumAccount.Payment memory p = _payment();
        (p.token, p.to, p.amount, p.fee) = (address(0), address(r), 1 ether, 0);
        _signPayment(p);
        r.arm(abi.encodeCall(QuantumAccount.pay, (p, pk, sig)));
        account.pay(p, pk, sig);
        assertEq(address(r).balance, 1 ether);
        assertEq(account.nonce(), 1);
    }

    function test_aSignatureWorksForOneAccountAndOneChain() public {
        QuantumAccount.Payment memory p = _payment();
        _signPayment(p);
        QuantumAccount other = QuantumAccount(payable(factory.createAccount(keccak256(pk), 0)));
        token.mint(address(other), 1000e18);
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        other.pay(p, pk, sig);
        vm.chainId(1952);
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.pay(p, pk, sig);
    }

    /*//////////////////////////////////////////////////////////////
                           KEYS AND RECOVERY
    //////////////////////////////////////////////////////////////*/

    function test_setKeys() public {
        _setKeys(keccak256(newPk), 0);
        assertEq(account.signerHash(), keccak256(newPk));
        assertEq(account.recoveryHash(), 0);
        QuantumAccount.Payment memory p = _payment();
        p.nonce = 1;
        _signPayment(p);
        vm.expectRevert(QuantumAccount.WrongKey.selector);
        account.pay(p, pk, sig);
    }

    function test_recoveryTakesEffectAfterTheDelay() public {
        _startRecovery(0);
        vm.expectRevert(
            abi.encodeWithSelector(QuantumAccount.RecoveryNotReady.selector, vm.getBlockTimestamp() + 3 days)
        );
        account.finishRecovery();
        vm.warp(vm.getBlockTimestamp() + 3 days);
        account.finishRecovery();
        assertEq(account.signerHash(), keccak256(newPk));
        assertEq(account.nonce(), 1);
        assertEq(account.recoveryReadyAt(), 0);
        vm.expectRevert(QuantumAccount.NoPendingRecovery.selector);
        account.finishRecovery();
    }

    function test_theOwnerCanCancelARecovery() public {
        _startRecovery(0);
        uint256 deadline = vm.getBlockTimestamp() + 1 hours;
        bytes32 h = keccak256(abi.encode(keccak256("CancelRecovery(uint256 nonce,uint256 deadline)"), 0, deadline));
        _accept(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, _digest(h)));
        account.cancelRecovery(0, deadline, pk, sig);
        vm.warp(vm.getBlockTimestamp() + 4 days);
        vm.expectRevert(QuantumAccount.NoPendingRecovery.selector);
        account.finishRecovery();
    }

    function test_settingKeysCancelsARecovery() public {
        _startRecovery(0);
        _setKeys(keccak256(pk), 0);
        vm.warp(vm.getBlockTimestamp() + 4 days);
        vm.expectRevert(QuantumAccount.NoPendingRecovery.selector);
        account.finishRecovery();
    }

    function test_aRecoverySignatureWorksOnce() public {
        uint256 deadline = _startRecovery(0);
        vm.expectRevert(abi.encodeWithSelector(QuantumAccount.WrongNonce.selector, 1));
        account.startRecovery(keccak256(newPk), 0, deadline, recPk, recSig);
    }

    function test_recoveryNeedsTheRecoveryKey() public {
        uint256 deadline = vm.getBlockTimestamp() + 1 hours;
        vm.expectRevert(QuantumAccount.BadSignature.selector);
        account.startRecovery(keccak256(newPk), 0, deadline, recPk, recSig);
        vm.expectRevert(QuantumAccount.WrongKey.selector);
        account.startRecovery(keccak256(newPk), 0, deadline, _bytes("other", 32), recSig);
        QuantumAccount none = QuantumAccount(payable(factory.createAccount(keccak256(pk), 0)));
        vm.expectRevert(QuantumAccount.NoRecoveryKey.selector);
        none.startRecovery(keccak256(newPk), 0, deadline, recPk, recSig);
    }

    /*//////////////////////////////////////////////////////////////
                                FACTORY
    //////////////////////////////////////////////////////////////*/

    function test_canBePaidBeforeItExistsThenPayInOneTransaction() public {
        address predicted = factory.accountAddress(keccak256(newPk), keccak256(recPk));
        assertEq(predicted.code.length, 0);
        token.mint(predicted, 200e18);
        QuantumAccount.Payment memory p = _payment();
        bytes32 digest = _digestFor(predicted, _paymentStruct(p));
        _accept(PQVerifier.ML_DSA_65, abi.encodePacked(newPk, sig, digest));
        address made = factory.createAndPay(keccak256(newPk), keccak256(recPk), p, newPk, sig);
        assertEq(made, predicted);
        assertEq(token.balanceOf(shop), 100e18);
    }

    function test_creatingTwiceReturnsTheSameAccount() public {
        assertEq(factory.createAccount(keccak256(pk), keccak256(recPk)), address(account));
    }

    function test_nobodyCanInitializeAgain() public {
        vm.expectRevert(QuantumAccount.AlreadyInitialized.selector);
        account.initialize(keccak256(newPk), 0);
        QuantumAccount implementation = QuantumAccount(payable(factory.implementation()));
        vm.expectRevert(QuantumAccount.AlreadyInitialized.selector);
        implementation.initialize(keccak256(newPk), 0);
    }

    function test_anEmptySignerIsRefused() public {
        vm.expectRevert(QuantumAccount.InvalidKeyHash.selector);
        factory.createAccount(0, keccak256(recPk));
    }

    /*//////////////////////////////////////////////////////////////
                                HELPERS
    //////////////////////////////////////////////////////////////*/

    function _payment() private view returns (QuantumAccount.Payment memory) {
        return QuantumAccount.Payment({
            token: address(token),
            to: shop,
            amount: 100e18,
            fee: 0.5e18,
            feeTo: feeTo,
            paymentId: keccak256("order 1"),
            nonce: 0,
            deadline: vm.getBlockTimestamp() + 10 minutes
        });
    }

    function _signPayment(QuantumAccount.Payment memory p) private {
        _accept(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, account.hashPayment(p)));
    }

    function _expectPayRevert(QuantumAccount.Payment memory p, bytes4 err) private {
        _signPayment(p);
        vm.expectRevert(err);
        account.pay(p, pk, sig);
    }

    function _setKeys(bytes32 signer, bytes32 recovery) private {
        uint256 deadline = vm.getBlockTimestamp() + 1 hours;
        bytes32 h = keccak256(
            abi.encode(
                keccak256("SetKeys(bytes32 signerHash,bytes32 recoveryHash,uint256 nonce,uint256 deadline)"),
                signer,
                recovery,
                account.nonce(),
                deadline
            )
        );
        _accept(PQVerifier.ML_DSA_65, abi.encodePacked(pk, sig, _digest(h)));
        account.setKeys(signer, recovery, account.nonce(), deadline, pk, sig);
    }

    function _startRecovery(uint256 n) private returns (uint256 deadline) {
        deadline = vm.getBlockTimestamp() + 1 hours;
        bytes32 h = keccak256(
            abi.encode(
                keccak256("StartRecovery(bytes32 newSignerHash,uint256 recoveryNonce,uint256 deadline)"),
                keccak256(newPk),
                n,
                deadline
            )
        );
        _accept(PQVerifier.SLH_DSA_SHA2_128S, abi.encodePacked(recPk, _digest(h), recSig));
        account.startRecovery(keccak256(newPk), n, deadline, recPk, recSig);
    }

    function _accept(address verifier, bytes memory input) private {
        vm.mockCall(verifier, input, abi.encode(1));
    }

    function _digest(bytes32 structHash) private view returns (bytes32) {
        return _digestFor(address(account), structHash);
    }

    function _digestFor(address a, bytes32 structHash) private view returns (bytes32) {
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("QuantumAccount"),
                keccak256("1"),
                block.chainid,
                a
            )
        );
        return keccak256(abi.encodePacked(hex"1901", domain, structHash));
    }

    function _paymentStruct(QuantumAccount.Payment memory p) private pure returns (bytes32) {
        return keccak256(
            abi.encode(
                keccak256(
                    "Payment(address token,address to,uint256 amount,uint256 fee,address feeTo,bytes32 paymentId,uint256 nonce,uint256 deadline)"
                ),
                p
            )
        );
    }

    function _bytes(string memory label, uint256 length) private pure returns (bytes memory out) {
        out = new bytes(length);
        for (uint256 i = 0; i < length; ++i) {
            out[i] = bytes1(keccak256(abi.encode(label, i / 32))[i % 32]);
        }
    }
}
