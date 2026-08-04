// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl}      from "@openzeppelin/contracts/access/AccessControl.sol";
import {ICredentialManager} from "./interfaces/ICredentialManager.sol";
import {IIdentityRegistry}  from "./interfaces/IIdentityRegistry.sol";
import {IDIDRegistry}       from "./interfaces/IDIDRegistry.sol";

// =============================================================================
//  CredentialManager
//
//  Concrete implementation of ICredentialManager.
//
//  Architecture summary
//  ────────────────────
//  • Depends on both IdentityRegistry and DIDRegistry (injected at
//    construction, stored as immutables to save gas).
//  • Single source of truth per credential: the `_credentials` mapping keyed
//    by `credentialId`.
//  • An append-only `_subjectCredentials` array mapping tracks all IDs issued
//    to a subject to support Rule 9 paginated reads.  This array is ONLY
//    appended to in issueCredential(); it is never modified or spliced by
//    revokeCredential(), which only flips the status enum in the main struct.
//  • credentialId derivation uses a monotonic `_credentialNonce` alongside
//    msg.sender, subject, and schemaHash.  This guarantees absolute uniqueness
//    for batch issuances within the same block, completely decoupling identity
//    generation from block timestamp granularity.
//  • All external inputs are validated (Rule 7).
//  • Checks-Effects-Interactions order is observed throughout (Rule 8).
// =============================================================================

/// @title  CredentialManager
/// @notice Issues, revokes, and verifies W3C-compatible Verifiable Credentials.
/// @author Satyam Krishna
contract CredentialManager is ICredentialManager, AccessControl {

    // =========================================================================
    //  ROLES
    // =========================================================================

    /// @notice Role required to issue a credential.
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    /// @notice Role that can call revokeCredential() on any credential.
    bytes32 public constant CREDENTIAL_ADMIN_ROLE = keccak256("CREDENTIAL_ADMIN_ROLE");

    // =========================================================================
    //  STATE
    // =========================================================================

    IIdentityRegistry private immutable _identityRegistry;
    IDIDRegistry      private immutable _didRegistry;

    /// @dev Monotonic counter for credential ID uniqueness.
    uint256 private _credentialNonce;

    /// @dev Primary store: credential ID → Credential struct.
    ///      Sentinel for "not found": _credentials[id].issuer == address(0).
    mapping(bytes32 => Credential) private _credentials;

    /// @dev Append-only array for paginated reads by subject.
    ///      Only modified (push) in issueCredential().  Never spliced.
    mapping(address => bytes32[]) private _subjectCredentials;

    // =========================================================================
    //  CONSTRUCTOR
    // =========================================================================

    /// @notice Deploy the CredentialManager and configure access control.
    /// @param  identityRegistry  Address of the deployed IdentityRegistry.
    /// @param  didRegistry       Address of the deployed DIDRegistry.
    /// @param  initialAdmin      Address granted DEFAULT_ADMIN_ROLE and
    ///                           CREDENTIAL_ADMIN_ROLE.
    constructor(
        address identityRegistry,
        address didRegistry,
        address initialAdmin
    ) {
        if (identityRegistry == address(0)) revert ZeroAddress();
        if (didRegistry      == address(0)) revert ZeroAddress();
        if (initialAdmin     == address(0)) revert ZeroAddress();

        _identityRegistry = IIdentityRegistry(identityRegistry);
        _didRegistry      = IDIDRegistry(didRegistry);

        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
        _grantRole(CREDENTIAL_ADMIN_ROLE, initialAdmin);
        
        // Administrators manage ISSUER_ROLE assignments
        _setRoleAdmin(ISSUER_ROLE, DEFAULT_ADMIN_ROLE);
        _setRoleAdmin(CREDENTIAL_ADMIN_ROLE, DEFAULT_ADMIN_ROLE);
    }

    // =========================================================================
    //  EXTERNAL — STATE-CHANGING
    // =========================================================================

    /// @notice Issue a new Verifiable Credential to a subject DID.
    ///
    /// @dev    ACCESS: ISSUER_ROLE holders whose IdentityRegistry entry is Active
    ///         (Assumption J).  Both conditions are checked independently so the
    ///         frontend can display a specific message for each failure case.
    ///
    ///         Subject eligibility: IDIDRegistry.isDIDActive(subject) must return
    ///         true (Assumption I).  This transitively checks that the subject has
    ///         a registered, non-deactivated DID AND an active IdentityRegistry
    ///         entry — one call gates all three requirements.
    ///
    ///         credentialId is derived deterministically from (issuer, subject,
    ///         schemaHash, global nonce).  The nonce guarantees uniqueness for
    ///         batch issuances of the same schema to the same subject in one block.
    ///
    /// @param  subject        The wallet whose DID will be the credential subject.
    ///                        Must have an active DID (IDIDRegistry.isDIDActive).
    /// @param  schemaHash     keccak256 of the schema/credential-type identifier.
    ///                        Must not be bytes32(0) — untyped credentials are rejected.
    /// @param  credentialCid  IPFS CID of the full W3C Verifiable Credential document.
    ///                        Must be non-empty.  Only the keccak256 hash is stored on-chain.
    /// @param  expiresAt      Expiry timestamp (seconds since epoch).
    ///                        Pass 0 for a credential that never expires (Assumption K).
    ///                        A non-zero value must be strictly greater than block.timestamp.
    /// @return credentialId   The derived bytes32 identifier for this credential.
    function issueCredential(
        address        subject,
        bytes32        schemaHash,
        string calldata credentialCid,
        uint64         expiresAt
    ) external returns (bytes32 credentialId) {
        // ── Checks ────────────────────────────────────────────────────────────
        // Access: must hold ISSUER_ROLE and have an Active identity.
        if (!hasRole(ISSUER_ROLE, msg.sender)) 
            revert IssuerNotEligible(msg.sender);

        if (!_identityRegistry.isActive(msg.sender))
            revert IssuerNotEligible(msg.sender);

        // Subject check: must have an active DID (and therefore active identity).
        if (!_didRegistry.isDIDActive(subject))
            revert SubjectNotEligible(subject);

        if (schemaHash == bytes32(0)) revert ZeroSchemaHash();
        if (bytes(credentialCid).length == 0) revert EmptyCredentialCid();

        if (expiresAt != 0 && expiresAt <= block.timestamp)
            revert ExpiryInThePast(expiresAt);

        // ── Effects ───────────────────────────────────────────────────────────
        // Global monotonic nonce guarantees unique IDs even for batch
        // issuances of the same schema to the same subject in one block.
        uint256 nonce = ++_credentialNonce;
        
        credentialId = keccak256(
            abi.encodePacked(msg.sender, subject, schemaHash, nonce)
        );

        uint64 ts = uint64(block.timestamp);

        _credentials[credentialId] = Credential({
            issuer:         msg.sender,
            status:         CredentialStatus.Active,
            issuedAt:       ts,
            subject:        subject,
            expiresAt:      expiresAt,
            credentialHash: keccak256(abi.encodePacked(credentialCid)),
            schemaHash:     schemaHash
        });

        // Append-only sync with main struct. Revocation does NOT splice this array.
        _subjectCredentials[subject].push(credentialId);

        // ── Interactions (events) ─────────────────────────────────────────────
        emit CredentialIssued(
            credentialId,
            msg.sender,
            subject,
            schemaHash,
            credentialCid,
            expiresAt,
            block.timestamp
        );
    }

    /// @notice Revoke an issued credential.
    ///
    /// @dev    ACCESS: The credential's original issuer (self-revocation) OR any
    ///         CREDENTIAL_ADMIN_ROLE holder (admin-forced revocation).
    ///         Because the access check is an OR between two unrelated parties,
    ///         it is handled inline rather than in a modifier — same pattern as
    ///         DIDRegistry.deactivateDID() (Rule 4 spirit preserved).
    ///
    ///         Revocation is permanent — there is no reinstatement path.
    ///         Once revoked, isCredentialValid() will permanently return false
    ///         for this credentialId regardless of the subject's identity status.
    ///
    ///         Revocation does NOT cascade to upstream identity/DID records
    ///         (Assumption L) and does NOT emit CredentialRevoked for any other
    ///         credentials held by the same subject.
    ///
    /// @param  credentialId  The bytes32 identifier of the credential to revoke.
    function revokeCredential(bytes32 credentialId) external {
        // ── Checks ────────────────────────────────────────────────────────────
        Credential storage _cred = _credentials[credentialId];

        if (_cred.issuer == address(0))
            revert CredentialNotFound(credentialId);
            
        if (_cred.status == CredentialStatus.Revoked)
            revert CredentialAlreadyRevoked(credentialId);

        // Access: original issuer OR an admin (OR-pattern documented in inline check).
        bool isIssuer = (_cred.issuer == msg.sender);
        bool isAdmin  = hasRole(CREDENTIAL_ADMIN_ROLE, msg.sender);
        if (!isIssuer && !isAdmin)
            revert NotCredentialIssuer(credentialId, msg.sender, _cred.issuer);

        // ── Effects ───────────────────────────────────────────────────────────
        _cred.status = CredentialStatus.Revoked;

        // Note: _subjectCredentials array is NOT modified. Revoked credentials
        // remain in the subject's history and are flagged Revoked upon read.

        // ── Interactions (events) ─────────────────────────────────────────────
        emit CredentialRevoked(credentialId, msg.sender, block.timestamp);
    }

    // =========================================================================
    //  EXTERNAL — READ-ONLY
    // =========================================================================

    function getCredential(bytes32 credentialId)
        external
        view
        returns (Credential memory)
    {
        Credential storage _cred = _credentials[credentialId];
        if (_cred.issuer == address(0)) revert CredentialNotFound(credentialId);
        return _cred;
    }

    function isCredentialValid(bytes32 credentialId) external view returns (bool) {
        Credential storage _cred = _credentials[credentialId];
        
        if (_cred.issuer == address(0)) return false;
        if (_cred.status != CredentialStatus.Active) return false;
        if (_cred.expiresAt != 0 && block.timestamp >= _cred.expiresAt) return false;
        
        // Assumption L: Upstream read-time check closes the revocation gap.
        if (!_didRegistry.isDIDActive(_cred.subject)) return false;

        return true;
    }

    function getCredentialsBySubject(
        address subject,
        uint256 offset,
        uint256 limit
    ) external view returns (bytes32[] memory) {
        // Enforce maximum limit per call, reverting on violation (Rule 9).
        if (limit > 100) revert LimitExceeded(limit, 100);

        bytes32[] storage subjectIds = _subjectCredentials[subject];
        uint256 total = subjectIds.length;

        if (offset >= total) {
            return new bytes32[](0);
        }

        uint256 remaining = total - offset;
        uint256 returnSize = remaining < limit ? remaining : limit;

        bytes32[] memory result = new bytes32[](returnSize);
        for (uint256 i = 0; i < returnSize; i++) {
            result[i] = subjectIds[offset + i];
        }

        return result;
    }
}
