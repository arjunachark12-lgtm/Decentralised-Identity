// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// =============================================================================
//  ICredentialManager
//
//  Interface for the CredentialManager contract.
//  Any future off-chain verifier, RBAC module (Student 4), or fraud-detection
//  consumer (Student 3) MUST depend on this interface, not the concrete
//  implementation, so event shapes and function signatures are stable.
//
//  Dependencies (both injected as constructor parameters — Rule 3)
//  ──────────────────────────────────────────────────────────────
//  • IIdentityRegistry — gating ISSUER eligibility check (isActive on issuer).
//  • IDIDRegistry      — gating SUBJECT eligibility check (isDIDActive on subject,
//                        which transitively checks IdentityRegistry status).
//
//  Assumptions locked before struct layout (per Rule 14)
//  ──────────────────────────────────────────────────────
//  ASSUMPTION I — Subject eligibility requires an active DID, not just an
//    active identity.  Credentials are issued to a did:ethr identifier per
//    W3C Verifiable Credentials conventions; the credential document references
//    the subject's DID string.  IDIDRegistry.isDIDActive(subject) is the gate;
//    it transitively checks IIdentityRegistry.isActive(subject) so CredentialManager
//    does not need to call IdentityRegistry directly for the subject check.
//
//  ASSUMPTION J — Issuer eligibility requires ISSUER_ROLE (OZ AccessControl)
//    AND IIdentityRegistry.isActive(msg.sender).  Issuers do NOT require an
//    active DID — institutional signers authenticate via wallet + role.
//    Confirm if enterprise use cases later demand issuer DID verification.
//
//  ASSUMPTION K — expiresAt == 0 means the credential never expires.
//    Expiration is detected at read-time (block.timestamp >= expiresAt &&
//    expiresAt != 0) and does NOT write CredentialStatus to Revoked.
//    Expiration and revocation are distinct conditions — conflating them would
//    prevent fraud-detection from distinguishing "expired naturally" from
//    "revoked for cause."  The isCredentialValid() function checks both.
//
//  ASSUMPTION L — Upstream revocation (identity/DID) is reflected in
//    isCredentialValid() at read-time via IDIDRegistry.isDIDActive(subject).
//    No cascade write: revoking an identity does NOT fire CredentialRevoked
//    events on all the subject's credentials.  The fraud-detection team must
//    NOT assume CredentialRevoked follows every IdentityStatusChanged(Revoked)
//    event — same pattern and reasoning as Assumption F in DIDRegistry.
//    Student 3: watch IdentityStatusChanged(Revoked) and correlate off-chain
//    rather than waiting for downstream CredentialRevoked events.
//
//  Hash storage per credential
//  ────────────────────────────
//  • credentialHash (bytes32) — keccak256(abi.encodePacked(credentialCid)):
//    fingerprint of the full W3C Verifiable Credential document on IPFS.
//  • schemaHash (bytes32) — keccak256(abi.encodePacked(schemaId)):
//    credential type identifier (e.g. keccak256("EducationCredential")).
//    Emitted as unindexed data in CredentialIssued so off-chain systems
//    (The Graph, fraud-detection) can filter by credential type without
//    fetching IPFS.  Not stored in a separate on-chain index (Rule 2).
//
//  Struct slot layout (4 slots)
//  ─────────────────────────────
//    Slot 0: issuer(20) + status(1) + issuedAt(8)   = 29 bytes
//    Slot 1: subject(20) + expiresAt(8)              = 28 bytes  [4 bytes pad]
//    Slot 2: credentialHash(32)
//    Slot 3: schemaHash(32)
//
//  Credential ID derivation
//  ─────────────────────────
//  credentialId = keccak256(abi.encodePacked(issuer, subject, schemaHash, nonce))
//  A global monotonic nonce increments on every issuance, guaranteeing absolute
//  uniqueness for every credential ID regardless of block timestamp granularity.
//  This allows issuers to batch-issue multiple credentials of the same schema
//  to the same subject in a single block without collision risk.
//
//  Paginated reads (Rule 9)
//  ─────────────────────────
//  Subject-centric queries use getCredentialsBySubject(address, offset, limit).
//  Limit is capped at 100 per call in the concrete implementation to prevent
//  gas exhaustion on the calling side.  Issuer-centric queries are handled
//  off-chain via the indexed `issuer` field in CredentialIssued events.
//
//  Team integration notes
//  ───────────────────────
//  • Student 3 (fraud detection): CredentialIssued is indexed on credentialId,
//    issuer, and subject.  schemaHash is unindexed event data — The Graph can
//    index it; direct eth_getLogs filter requires fetching all and filtering.
//    Event shapes are stable after this interface is published.
//  • Student 4 (auth/RBAC): isCredentialValid(credentialId) is the primary
//    gate.  Returns false (never reverts) for invalid/expired/upstream-revoked
//    credentials so callers can branch cleanly without try/catch.
// =============================================================================

/// @title  ICredentialManager
/// @notice Minimum public surface for issuing, revoking, and verifying
///         W3C-compatible Verifiable Credentials on-chain.
///         Credentials are issued to did:ethr DIDs (subject must have an active
///         DID) by wallets holding ISSUER_ROLE (with an active IdentityRegistry
///         entry).  The full VC document lives on IPFS; only its content hash,
///         schema hash, and lifecycle metadata are stored on-chain.
/// @author Satyam Krishna
interface ICredentialManager {

    // =========================================================================
    //  ENUMS
    // =========================================================================

    /// @notice Lifecycle states for an issued credential.
    /// @dev    Two-state only.  Expiration is handled by the separate `expiresAt`
    ///         timestamp field (Assumption K) — using a third enum value for
    ///         "Expired" would require scheduled state writes, which are not
    ///         possible without an external keeper, and would conflate two
    ///         distinct conditions the fraud-detection model needs to distinguish.
    enum CredentialStatus {
        Active,  // 0 — credential is valid (subject to expiry and upstream checks)
        Revoked  // 1 — explicitly revoked by the issuer or a CREDENTIAL_ADMIN_ROLE holder
    }

    // =========================================================================
    //  STRUCTS
    // =========================================================================

    /// @notice On-chain record for a single issued credential.
    /// @dev    Slot layout documented in the file header.
    ///         `credentialId` (the mapping key) is not stored in the struct —
    ///         it is derived deterministically from (issuer, subject, schemaHash,
    ///         issuedAt) and is always known by the caller who has the struct.
    struct Credential {
        // ── Slot 0 (29 / 32 bytes used) ───────────────────────────────────
        address          issuer;    // wallet that issued this credential; holds ISSUER_ROLE
        CredentialStatus status;   // Active or Revoked
        uint64           issuedAt; // block.timestamp at issuance
        // ── Slot 1 (28 / 32 bytes used) ───────────────────────────────────
        address          subject;    // wallet whose DID this credential describes
        uint64           expiresAt;  // block.timestamp after which credential is expired;
                                     // 0 = never expires (Assumption K)
        // ── Slot 2 (32 / 32 bytes used) ───────────────────────────────────
        bytes32          credentialHash; // keccak256(abi.encodePacked(credentialCid))
        // ── Slot 3 (32 / 32 bytes used) ───────────────────────────────────
        bytes32          schemaHash;     // keccak256(abi.encodePacked(schemaId))
    }

    // =========================================================================
    //  CUSTOM ERRORS  (Rule 5)
    // =========================================================================

    /// @notice Thrown when a lookup targets a credentialId with no record.
    error CredentialNotFound(bytes32 credentialId);

    /// @notice Thrown when getCredentialsBySubject() is called with a limit
    ///         exceeding the maximum allowed paginated return size.
    /// @param  requested  The limit requested by the caller.
    /// @param  max        The maximum allowed limit (e.g., 100).
    error LimitExceeded(uint256 requested, uint256 max);

    /// @notice Thrown when revokeCredential() is called on a credential that
    ///         is already in the Revoked state.
    error CredentialAlreadyRevoked(bytes32 credentialId);

    /// @notice Thrown when a zero address is supplied where one is not allowed.
    error ZeroAddress();

    /// @notice Thrown when an empty string is supplied for the credential CID.
    error EmptyCredentialCid();

    /// @notice Thrown when bytes32(0) is supplied for the schema hash.
    ///         Every credential must have a typed schema — untyped credentials
    ///         cannot be filtered by the fraud-detection model.
    error ZeroSchemaHash();

    /// @notice Thrown when a caller with ISSUER_ROLE has an identity that is
    ///         not Active in IdentityRegistry (Suspended or Revoked issuer).
    /// @param  issuer  The address whose identity is not Active.
    error IssuerNotEligible(address issuer);

    /// @notice Thrown when issueCredential() is called for a subject whose
    ///         DID is not active (IDIDRegistry.isDIDActive returns false).
    ///         Covers: no DID created, DID deactivated, identity not Active.
    /// @param  subject  The address whose DID is not active.
    error SubjectNotEligible(address subject);

    /// @notice Thrown when issueCredential() is called with an expiresAt value
    ///         that is already in the past (and non-zero).
    /// @param  expiresAt  The invalid expiry timestamp supplied.
    error ExpiryInThePast(uint64 expiresAt);

    /// @notice Thrown when revokeCredential() is called by an address that is
    ///         neither the credential's issuer nor a CREDENTIAL_ADMIN_ROLE holder.
    /// @param  caller  The address that attempted revocation.
    /// @param  issuer  The address that issued the credential.
    error NotCredentialIssuer(bytes32 credentialId, address caller, address issuer);

    // =========================================================================
    //  EVENTS  (Rule 6)
    // =========================================================================

    /// @notice Emitted when a new credential is successfully issued.
    ///
    /// @dev    Indexed parameters (3 maximum per event):
    ///           credentialId — primary lookup key for off-chain resolvers.
    ///           issuer       — enables per-issuer activity monitoring (fraud
    ///                          detection: spike in issuances from one issuer).
    ///           subject      — enables per-subject credential history queries.
    ///         Non-indexed in event data:
    ///           schemaHash   — credential type; The Graph can index this field
    ///                          even though it is not an EVM log topic.  Direct
    ///                          eth_getLogs type filtering requires fetching all
    ///                          CredentialIssued events and filtering client-side.
    ///           credentialCid — raw IPFS CID; off-chain resolvers use this to
    ///                           fetch the full Verifiable Credential document.
    ///           expiresAt     — 0 means no expiry; non-zero is the expiry timestamp.
    ///           timestamp     — block.timestamp at issuance.
    ///
    /// @param  credentialId   The derived credential identifier (indexed).
    /// @param  issuer         The issuing wallet (indexed).
    /// @param  subject        The subject wallet (indexed).
    /// @param  schemaHash     keccak256 of the schema/credential-type identifier.
    /// @param  credentialCid  Raw IPFS CID of the full VC document.
    /// @param  expiresAt      Expiry timestamp (0 = never expires).
    /// @param  timestamp      block.timestamp at issuance.
    event CredentialIssued(
        bytes32 indexed credentialId,
        address indexed issuer,
        address indexed subject,
        bytes32         schemaHash,
        string          credentialCid,
        uint64          expiresAt,
        uint256         timestamp
    );

    /// @notice Emitted when a credential is explicitly revoked.
    /// @dev    `revokedBy` distinguishes self-revocation by the issuer from
    ///         admin-forced revocation — same audit rationale as DIDDeactivated.
    ///         Note: this event does NOT fire when a subject's identity is
    ///         revoked upstream.  See Assumption L and the file-header team note.
    /// @param  credentialId  The revoked credential (indexed).
    /// @param  revokedBy     The address that called revokeCredential() (indexed).
    /// @param  timestamp     block.timestamp at revocation.
    event CredentialRevoked(
        bytes32 indexed credentialId,
        address indexed revokedBy,
        uint256         timestamp
    );

    // =========================================================================
    //  FUNCTIONS
    // =========================================================================

    // ── State-changing ────────────────────────────────────────────────────────

    /// @notice Issue a new Verifiable Credential to a subject DID.
    ///
    /// @dev    ACCESS: ISSUER_ROLE holders whose IdentityRegistry entry is Active
    ///         (Assumption J).  Verified with IIdentityRegistry.isActive(msg.sender).
    ///
    ///         Subject eligibility: IDIDRegistry.isDIDActive(subject) must return
    ///         true (Assumption I).  This transitively checks that the subject has
    ///         a registered, non-deactivated DID AND an active IdentityRegistry
    ///         entry — one call gates all three requirements.
    ///
    ///         credentialId is derived deterministically and uniquely:
    ///           keccak256(abi.encodePacked(msg.sender, subject, schemaHash, nonce))
    ///         A global nonce ensures batch issuances within the same block
    ///         never collide.
    ///
    ///         The raw credentialCid is emitted in the event; only its keccak256
    ///         hash is stored on-chain.  The schema identifier is passed as a
    ///         pre-computed bytes32 hash so no string storage is needed on-chain.
    ///
    /// @param  subject        The wallet whose DID will be the credential subject.
    ///                        Must have an active DID (IDIDRegistry.isDIDActive).
    /// @param  schemaHash     keccak256 of the schema/credential-type identifier.
    ///                        Must not be bytes32(0) — untyped credentials are rejected.
    /// @param  credentialCid  IPFS CID of the full W3C Verifiable Credential document.
    ///                        Must be non-empty.
    /// @param  expiresAt      Expiry timestamp (seconds since epoch).
    ///                        Pass 0 for a credential that never expires (Assumption K).
    ///                        A non-zero value must be strictly greater than block.timestamp.
    /// @return credentialId   The derived bytes32 identifier for this credential.
    function issueCredential(
        address        subject,
        bytes32        schemaHash,
        string calldata credentialCid,
        uint64         expiresAt
    ) external returns (bytes32 credentialId);

    /// @notice Revoke an issued credential.
    ///
    /// @dev    ACCESS: The credential's issuer (self-revocation) OR any
    ///         CREDENTIAL_ADMIN_ROLE holder (admin-forced revocation).
    ///         Because the access check is an OR between two unrelated parties,
    ///         it is handled inline in the function body — same pattern and
    ///         reasoning as DIDRegistry.deactivateDID() (Rule 4 spirit preserved).
    ///
    ///         Revocation is permanent — there is no reinstatement path.
    ///
    ///         Revocation does NOT cascade to upstream identity/DID records
    ///         (Assumption L).  It only marks this specific credential as Revoked.
    ///
    /// @param  credentialId  The identifier of the credential to revoke.
    function revokeCredential(bytes32 credentialId) external;

    // ── Read-only ─────────────────────────────────────────────────────────────

    /// @notice Return the full Credential struct for a given credential ID.
    /// @dev    ACCESS: Unrestricted view.
    ///         Reverts with CredentialNotFound if no record exists.
    ///         A successful return does NOT imply validity — check the `status`
    ///         and `expiresAt` fields, or call isCredentialValid() for the full
    ///         four-condition check including upstream DID/identity status.
    /// @param  credentialId  The credential identifier to look up.
    /// @return               The full Credential struct.
    function getCredential(bytes32 credentialId)
        external
        view
        returns (Credential memory);

    /// @notice Return true only if a credential satisfies all four validity conditions.
    ///
    /// @dev    ACCESS: Unrestricted view.  Primary gate for Student 4 (auth/RBAC).
    ///         The four conditions (ALL must hold):
    ///           1. Credential record exists.
    ///           2. credential.status == Active.
    ///           3. expiresAt == 0 OR block.timestamp < expiresAt (not expired).
    ///           4. IDIDRegistry.isDIDActive(credential.subject) == true
    ///              (subject's DID is non-deactivated AND IdentityRegistry Active).
    ///         Returns false without reverting if any condition fails.
    ///         This is the correct behaviour for a validity gate — callers should
    ///         not need try/catch to handle invalid credentials.
    ///
    ///         ASSUMPTION L reminder: condition 4 closes the upstream-revocation
    ///         gap without requiring a CredentialRevoked event per identity revocation.
    ///
    /// @param  credentialId  The credential to validate.
    /// @return               True iff all four conditions hold simultaneously.
    function isCredentialValid(bytes32 credentialId) external view returns (bool);

    /// @notice Return a paginated list of credential IDs issued to a given subject.
    ///
    /// @dev    ACCESS: Unrestricted view.  Rule 9 compliance — returns a slice,
    ///         not the full array.  Reverts with LimitExceeded if limit > 100.
    ///         Pass a smaller limit for lower gas cost.
    ///         Call repeatedly with increasing offset to paginate through all
    ///         credentials.  An empty return slice signals end of results.
    ///
    ///         Returns credential IDs only — callers fetch full records with
    ///         getCredential(id) as needed.  This avoids copying large arrays
    ///         of structs when the caller may only need a subset.
    ///
    ///         Issuer-centric queries are handled off-chain via the indexed
    ///         `issuer` field in CredentialIssued events — no on-chain
    ///         issuer index exists (would require a second mapping per issuer,
    ///         complicating atomic updates; the event index is sufficient).
    ///
    /// @param  subject  The wallet address whose credentials to list.
    /// @param  offset   Zero-based start index into the subject's credential list.
    /// @param  limit    Maximum number of IDs to return (reverts if > 100).
    /// @return          Array of credentialId bytes32 values (may be shorter than
    ///                  `limit` if fewer records remain after `offset`).
    function getCredentialsBySubject(
        address subject,
        uint256 offset,
        uint256 limit
    ) external view returns (bytes32[] memory);
}
