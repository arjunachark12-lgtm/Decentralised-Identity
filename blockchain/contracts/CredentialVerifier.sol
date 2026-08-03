// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl}          from "@openzeppelin/contracts/access/AccessControl.sol";
import {ICredentialManager}     from "./interfaces/ICredentialManager.sol";
import {ITrustedIssuerRegistry} from "./interfaces/ITrustedIssuerRegistry.sol";
import {ICredentialVerifier}    from "./interfaces/ICredentialVerifier.sol";
import {INullifierRegistry}     from "./interfaces/INullifierRegistry.sol";
import {IVerifier}              from "./interfaces/IVerifier.sol";

// =============================================================================
//  CredentialVerifier  —  v1.1
//
//  Architecture (ADR-001, ADR-002, ADR-008)
//  ─────────────────────────────────────────
//  • Single Responsibility: ZK proof gatekeeper. Validates that a proof is
//    cryptographically bound to a specific, valid, non-expired, non-revoked
//    credential issued by a trusted issuer, and that the proof has never been
//    submitted before (nullifier check).
//
//  • Dependencies (all injected at construction — immutable):
//      CredentialManager      — source of truth for credential status
//      TrustedIssuerRegistry  — source of truth for issuer trust
//      NullifierRegistry      — source of truth for nullifier usage (ADR-002)
//
//  • The Groth16 Verifier address is mutable (setVerifier) to allow circuit
//    version upgrades (ADR-017) without redeploying this contract.
//    Setting to address(0) acts as an emergency soft-pause (ADR-016).
//
//  Verification pipeline (in order — ALL checks must pass):
//    Step 1:  Validate public signals array length
//    Step 2:  Fetch credential from CredentialManager
//    Step 3:  Check credential status == Active
//    Step 4:  Check credential expiry (ADR-008) ← NEW in v1.1
//    Step 5:  Check issuer trust for this schema
//    Step 6:  Verify credential hash binding (publicSignals[0])
//    Step 7:  Verify issuer key hash binding (publicSignals[4])
//    Step 8:  Check nullifier not already used (ADR-002) ← NEW in v1.1
//    Step 9:  Verify Groth16 proof
//    Step 10: Mark nullifier as used (ADR-002) ← NEW in v1.1
//    Step 11: Emit ProofVerified
//
//  Any failure emits ProofRejected(credentialId, caller, reason) and returns
//  false — never reverts — so callers receive a deterministic boolean result.
//
//  v1.1 changes over v1.0:
//  ─────────────────────────
//  • Added Step 4: expiry check (ADR-008). Prevents expired credentials from
//    passing ZK verification even when status == Active.
//  • Added Steps 8 & 10: nullifier check + store via NullifierRegistry
//    (ADR-002). Prevents replay attacks.
//  • NullifierRegistry is an immutable dependency injected at construction.
//  • publicSignals[3] is reserved for the nullifier in the V1 circuit layout.
// =============================================================================

/// @title  CredentialVerifier
/// @notice ZK-proof gatekeeper that validates credentials and prevents replay attacks.
/// @author zkIdentity Engineering
/// @custom:version 1.1
/// @custom:adr     ADR-001, ADR-002, ADR-008
contract CredentialVerifier is ICredentialVerifier, AccessControl {

    // =========================================================================
    //  CONSTANTS
    // =========================================================================

    /// @dev The BN128 scalar field modulus.  All public signals are reduced
    ///      mod this value by snarkjs before being returned as uint256.
    uint256 private constant SNARK_SCALAR_FIELD =
        21888242871839275222246405745257275088548364400416034343698204186575808495617;

    /// @dev Expected number of public signals for Circuit V1.
    ///      Index layout: [0]=credentialHash, [1]=currentTimestamp,
    ///                    [2]=minimumAge, [3]=nullifier, [4]=issuerKeyHash
    uint256 private constant V1_SIGNAL_COUNT = 5;

    // =========================================================================
    //  STATE
    // =========================================================================

    ICredentialManager     private immutable _credentialManager;
    ITrustedIssuerRegistry private immutable _trustedIssuerRegistry;
    INullifierRegistry     private immutable _nullifierRegistry;
    IVerifier              private           _verifier; // mutable for upgrades

    // =========================================================================
    //  CONSTRUCTOR
    // =========================================================================

    /// @param credentialManager     Address of the deployed CredentialManager.
    /// @param trustedIssuerRegistry Address of the deployed TrustedIssuerRegistry.
    /// @param nullifierRegistry     Address of the deployed NullifierRegistry.
    /// @param initialAdmin          Address granted DEFAULT_ADMIN_ROLE.
    constructor(
        address credentialManager,
        address trustedIssuerRegistry,
        address nullifierRegistry,
        address initialAdmin
    ) {
        if (credentialManager    == address(0)) revert ZeroAddress();
        if (trustedIssuerRegistry == address(0)) revert ZeroAddress();
        if (nullifierRegistry    == address(0)) revert ZeroAddress();
        if (initialAdmin         == address(0)) revert ZeroAddress();

        _credentialManager     = ICredentialManager(credentialManager);
        _trustedIssuerRegistry = ITrustedIssuerRegistry(trustedIssuerRegistry);
        _nullifierRegistry     = INullifierRegistry(nullifierRegistry);

        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
    }

    // =========================================================================
    //  ADMIN
    // =========================================================================

    /// @notice Set or replace the Groth16 verifier contract.
    ///         Setting to address(0) acts as an emergency soft-pause (ADR-016):
    ///         all subsequent verifyCredential() calls will reject at Step 9.
    /// @dev ACCESS: DEFAULT_ADMIN_ROLE only.
    function setVerifier(address verifier) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _verifier = IVerifier(verifier);
    }

    // =========================================================================
    //  VERIFICATION PIPELINE
    // =========================================================================

    /// @notice Validate a ZK proof against an on-chain credential.
    ///
    /// @dev    The function intentionally does NOT revert on validation failures;
    ///         it emits ProofRejected and returns false. This allows callers to
    ///         handle the failure gracefully without a top-level revert consuming
    ///         all remaining gas.
    ///
    /// @param credentialId The bytes32 identifier in CredentialManager.
    /// @param proof        The Groth16 proof struct with pA, pB, pC, publicSignals.
    /// @return             True iff ALL pipeline steps pass.
    function verifyCredential(
        bytes32 credentialId,
        Proof calldata proof
    ) external returns (bool) {

        // ── Step 1: Validate signal count ─────────────────────────────────────
        if (proof.publicSignals.length < V1_SIGNAL_COUNT) {
            emit ProofRejected(credentialId, msg.sender, "InvalidPublicSignalCount");
            return false;
        }

        // ── Step 2: Fetch credential ───────────────────────────────────────────
        ICredentialManager.Credential memory cred;
        try _credentialManager.getCredential(credentialId) returns (
            ICredentialManager.Credential memory _cred
        ) {
            cred = _cred;
        } catch {
            emit ProofRejected(credentialId, msg.sender, "CredentialNotFound");
            return false;
        }

        // ── Step 3: Check status ───────────────────────────────────────────────
        if (cred.status != ICredentialManager.CredentialStatus.Active) {
            emit ProofRejected(credentialId, msg.sender, "CredentialNotActive");
            return false;
        }

        // ── Step 4: Check expiry (ADR-008) ────────────────────────────────────
        // Deliberately separate from Step 3 so the rejection reason is specific.
        // A credential with status=Active and a past expiresAt must fail.
        if (cred.expiresAt != 0 && block.timestamp >= uint256(cred.expiresAt)) {
            emit ProofRejected(credentialId, msg.sender, "CredentialExpired");
            return false;
        }

        // ── Step 5: Check issuer trust ─────────────────────────────────────────
        if (!_trustedIssuerRegistry.isIssuerTrustedForSchema(cred.issuer, cred.schemaHash)) {
            emit ProofRejected(credentialId, msg.sender, "UntrustedIssuerOrSchema");
            return false;
        }

        // ── Step 6: Credential hash binding ───────────────────────────────────
        // publicSignals[0] must equal uint256(cred.credentialHash) % SNARK_SCALAR_FIELD.
        // This cryptographically binds the proof to THIS specific credential.
        uint256 expectedHash = uint256(cred.credentialHash) % SNARK_SCALAR_FIELD;
        if (proof.publicSignals[0] != expectedHash) {
            emit ProofRejected(credentialId, msg.sender, "CredentialHashMismatch");
            return false;
        }

        // ── Step 7: Issuer key hash binding ───────────────────────────────────
        // publicSignals[4] must match the registered EdDSA key hash for this issuer.
        // This prevents proofs generated with arbitrary (or dummy) keys from passing.
        uint256 registeredKeyHash = _trustedIssuerRegistry.getIssuerKeyHash(cred.issuer);
        if (proof.publicSignals[4] != registeredKeyHash) {
            emit ProofRejected(credentialId, msg.sender, "InvalidIssuerKeyHash");
            return false;
        }

        // ── Step 8: Nullifier check — replay protection (ADR-002) ─────────────
        // publicSignals[3] is the nullifier: Poseidon(holderSecret, credentialHash)
        // Rejecting used nullifiers prevents double-voting / credential replay.
        uint256 nullifier = proof.publicSignals[3];
        if (_nullifierRegistry.isUsed(nullifier)) {
            emit ProofRejected(credentialId, msg.sender, "NullifierAlreadyUsed");
            return false;
        }

        // ── Step 9: Groth16 proof verification ────────────────────────────────
        // address(0) acts as a soft-pause (ADR-016): rejects all proofs.
        if (address(_verifier) == address(0)) {
            emit ProofRejected(credentialId, msg.sender, "VerifierNotSet");
            return false;
        }
        bool isValid = _verifier.verifyProof(proof.pA, proof.pB, proof.pC, proof.publicSignals);
        if (!isValid) {
            emit ProofRejected(credentialId, msg.sender, "InvalidProof");
            return false;
        }

        // ── Step 10: Mark nullifier used (ADR-002) ────────────────────────────
        // Called AFTER Groth16 verification to avoid burning a nullifier on an
        // invalid proof. NullifierRegistry will revert if already used (belt-and-
        // suspenders on top of the Step 8 check).
        _nullifierRegistry.markUsed(nullifier);

        // ── Step 11: Emit success ──────────────────────────────────────────────
        emit ProofVerified(credentialId, msg.sender, cred.credentialHash);
        return true;
    }
}
