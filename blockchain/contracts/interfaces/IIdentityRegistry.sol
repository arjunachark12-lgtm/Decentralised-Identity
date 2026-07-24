// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// =============================================================================
//  IIdentityRegistry  —  v1.1
//
//  Interface for the IdentityRegistry contract.
//
//  Downstream contracts (DIDRegistry, CredentialManager, ZKPVerifier) MUST
//  depend on this interface rather than the concrete implementation.  Each
//  consumer receives the registry address as a constructor parameter and calls
//  only the functions declared here, so the concrete implementation can be
//  upgraded behind this surface without touching dependent contracts.
//
//  v1.1 additions over v1.0
//  ────────────────────────
//  • Semantic admin helpers: suspendIdentity(), reactivateIdentity(),
//    revokeIdentity() — clearer call sites than the generic updateStatus().
//  • Granular read helpers: getIdentityStatus(), getCIDHash(), getCreatedAt(),
//    getUpdatedAt() — avoids decoding a full struct when only one field is needed.
//  • Frontend composite helper: getWalletStatusSummary() — single call that
//    returns everything the React dashboard loading screen needs.
//  • canRegister() — pre-flight check so the frontend can branch before sending
//    a registration transaction.
//  • identityExists() — explicit alias for isRegistered(); preferred name for
//    downstream contracts to use as an existence guard.
//  • isActiveIdentity() — explicit alias for isActive(); preferred name for
//    downstream contracts to use as an active-status guard.
//  • updateCIDHash(bytes32) — direct bytes32 CID-hash update (complements the
//    existing updateIdentity(string) which accepts the raw IPFS CID).
//  • getIdentityCount() — returns the cumulative registration counter.
//  • New events: IdentitySuspended, IdentityReactivated, IdentityRevoked,
//    CIDHashUpdated.
//  • New errors: AlreadySuspended, AlreadyRevoked, InvalidCIDHash,
//    UnauthorizedCaller.
//
//  Data-model notes (unchanged from v1.0)
//  ────────────────────────────────────────
//  • PII (name, email) is stored exclusively inside the IPFS document the CID
//    points to.  Nothing in this struct is personally identifiable.
//  • cidHash = keccak256(abi.encodePacked(ipfsCid)).  The raw CID string is
//    emitted in events so off-chain systems can resolve the IPFS document; it
//    is never stored as a dynamic string on-chain.
//  • Struct fields are ordered to minimise storage slots (Rule 10):
//      Slot 0: owner(20) + status(1) + createdAt(8) = 29 bytes  [3 bytes pad]
//      Slot 1: updatedAt(8)                          =  8 bytes  [24 bytes pad]
//      Slot 2: cidHash(32)                           = 32 bytes
//    Total: 3 slots for the fixed-size fields.  No dynamic strings on-chain.
// =============================================================================

/// @title  IIdentityRegistry
/// @notice Minimum public surface that downstream contracts (DIDRegistry,
///         CredentialManager, ZKPVerifier) depend on.  Every function declared
///         here has a concrete counterpart in IdentityRegistry.sol.
/// @author Satyam Krishna
interface IIdentityRegistry {

    // =========================================================================
    //  ENUMS
    // =========================================================================

    /// @notice Lifecycle states for a registered identity.
    /// @dev    Ordered so that the default zero-value (0) maps to Active,
    ///         which is the only valid state immediately after registration.
    ///         Suspended is a reversible admin action; Revoked is permanent
    ///         and cannot transition back to Active or Suspended.
    ///         A wallet whose identity is Revoked may NOT re-register.
    enum IdentityStatus {
        Active,     // 0 — default; identity is valid and usable
        Suspended,  // 1 — temporarily disabled; can be re-activated by admin
        Revoked     // 2 — permanently disabled; cannot transition to any other state
    }

    // =========================================================================
    //  STRUCTS
    // =========================================================================

    /// @notice On-chain record for a single registered identity.
    /// @dev    Slot layout documented in the file header.
    ///         The `owner` field is the canonical identifier — it equals the
    ///         wallet address used to register and is also the mapping key in
    ///         the concrete contract, so it is stored in the struct as well for
    ///         completeness when the struct is returned to external callers.
    struct Identity {
        // -- Slot 0 (29 / 32 bytes used) ───────────────────────────────────
        address        owner;      // wallet that registered; canonical identifier
        IdentityStatus status;     // current lifecycle state
        uint64         createdAt;  // block.timestamp at registration (valid until year 584,942)
        // -- Slot 1 (8 / 32 bytes used) ────────────────────────────────────
        uint64         updatedAt;  // block.timestamp of the last CID update; equals
                                   // createdAt until the first updateIdentity() call
        // -- Slot 2 (32 / 32 bytes used) ───────────────────────────────────
        bytes32        cidHash;    // keccak256(abi.encodePacked(ipfsCid)) — the
                                   // on-chain fingerprint of the IPFS document that
                                   // carries all PII and credential metadata
    }

    // =========================================================================
    //  CUSTOM ERRORS
    // =========================================================================

    // -- Registration errors ───────────────────────────────────────────────────

    /// @notice Thrown when a wallet that already has a registered identity
    ///         (in any status) attempts to register again.
    error AlreadyRegistered(address wallet);

    // -- Lookup / existence errors ─────────────────────────────────────────────

    /// @notice Thrown when the looked-up wallet has no identity record.
    error IdentityNotFound(address wallet);

    // -- Input validation errors ───────────────────────────────────────────────

    /// @notice Thrown when a zero address is passed where one is not allowed.
    error ZeroAddress();

    /// @notice Thrown when an empty string is passed for the IPFS CID.
    error EmptyCid();

    /// @notice Thrown when a bytes32(0) value is passed where a valid CID hash
    ///         is required.  Prevents the zero-hash sentinel from entering
    ///         storage through the updateCIDHash() path.
    error InvalidCIDHash();

    // -- Access control errors ─────────────────────────────────────────────────

    /// @notice Thrown when a caller who is not the identity owner attempts an
    ///         owner-only operation (e.g. updateIdentity, updateCIDHash).
    /// @param  caller  The address that attempted the call.
    /// @param  owner   The address that owns the identity.
    error NotIdentityOwner(address caller, address owner);

    /// @notice Thrown when a caller who lacks the required role attempts an
    ///         admin-only operation.  Complements OpenZeppelin's AccessControl
    ///         revert to provide a named, ABI-decodable error.
    error UnauthorizedCaller();

    // -- State-transition errors ───────────────────────────────────────────────

    /// @notice Thrown when a requested status transition is not permitted by
    ///         the lifecycle rules (e.g. Revoked to Active).
    /// @param  wallet   The identity being transitioned.
    /// @param  current  The identity's current status.
    /// @param  next     The requested (illegal) next status.
    error InvalidStatusTransition(
        address        wallet,
        IdentityStatus current,
        IdentityStatus next
    );

    /// @notice Thrown when a function that requires an Active identity is
    ///         called for a Suspended or Revoked identity.
    /// @param  wallet  The identity whose status is not Active.
    /// @param  status  The actual current status.
    error IdentityNotActive(address wallet, IdentityStatus status);

    /// @notice Thrown when suspendIdentity() is called on an identity that is
    ///         already in the Suspended state.
    error AlreadySuspended(address wallet);

    /// @notice Thrown when any state-changing admin function is called on an
    ///         identity that is already in the terminal Revoked state.
    error AlreadyRevoked(address wallet);

    // =========================================================================
    //  EVENTS
    // =========================================================================

    // -- Owner-initiated events ────────────────────────────────────────────────

    /// @notice Emitted when a new identity is successfully registered.
    /// @param  owner     The wallet address of the new identity owner (indexed).
    /// @param  cidHash   The keccak256 hash of the initial IPFS CID (indexed,
    ///                   allows off-chain listeners to detect CID re-use).
    /// @param  ipfsCid   The raw IPFS CID string (not indexed; consumed by
    ///                   off-chain resolvers that need to fetch the document).
    /// @param  timestamp block.timestamp at registration.
    event IdentityRegistered(
        address indexed owner,
        bytes32 indexed cidHash,
        string          ipfsCid,
        uint256         timestamp
    );

    /// @notice Emitted when an identity owner uploads a new IPFS document and
    ///         updates their on-chain CID reference via updateIdentity().
    /// @param  owner      The identity owner whose CID changed (indexed).
    /// @param  oldCidHash The previous CID hash (indexed; lets listeners detect
    ///                    which document was superseded).
    /// @param  newCidHash The new CID hash (indexed).
    /// @param  newIpfsCid The raw new IPFS CID string (for off-chain resolvers).
    /// @param  timestamp  block.timestamp of the update.
    event IdentityUpdated(
        address indexed owner,
        bytes32 indexed oldCidHash,
        bytes32 indexed newCidHash,
        string          newIpfsCid,
        uint256         timestamp
    );

    /// @notice Emitted when an identity owner directly updates the CID hash
    ///         on-chain via updateCIDHash().  Distinct from IdentityUpdated so
    ///         off-chain listeners can differentiate the two update paths.
    /// @param  owner      The identity owner (indexed).
    /// @param  oldCidHash The previous CID hash (indexed).
    /// @param  newCidHash The newly committed CID hash (indexed).
    /// @param  timestamp  block.timestamp of the update.
    event CIDHashUpdated(
        address indexed owner,
        bytes32 indexed oldCidHash,
        bytes32 indexed newCidHash,
        uint256         timestamp
    );

    // -- Admin-initiated events ────────────────────────────────────────────────

    /// @notice Emitted when an admin changes an identity's lifecycle status
    ///         via the generic updateStatus() function.
    /// @param  wallet     The identity whose status changed (indexed).
    /// @param  oldStatus  The previous status.
    /// @param  newStatus  The new status.
    /// @param  timestamp  block.timestamp of the transition.
    event IdentityStatusChanged(
        address indexed        wallet,
        IdentityStatus         oldStatus,
        IdentityStatus         newStatus,
        uint256                timestamp
    );

    /// @notice Emitted when an admin suspends an identity via suspendIdentity().
    ///         Dedicated event so frontend dashboards and monitoring services can
    ///         subscribe to a single, unambiguous topic for suspension alerts.
    /// @param  wallet    The suspended identity's wallet address (indexed).
    /// @param  timestamp block.timestamp of the suspension.
    event IdentitySuspended(address indexed wallet, uint256 timestamp);

    /// @notice Emitted when an admin re-activates a suspended identity via
    ///         reactivateIdentity().
    /// @param  wallet    The re-activated identity's wallet address (indexed).
    /// @param  timestamp block.timestamp of re-activation.
    event IdentityReactivated(address indexed wallet, uint256 timestamp);

    /// @notice Emitted when an admin permanently revokes an identity via
    ///         revokeIdentity().  Once emitted for a wallet, no further
    ///         status-change events for that wallet are possible.
    /// @param  wallet    The revoked identity's wallet address (indexed).
    /// @param  timestamp block.timestamp of revocation.
    event IdentityRevoked(address indexed wallet, uint256 timestamp);

    // =========================================================================
    //  FUNCTIONS
    // =========================================================================

    // -- State-changing — owner ────────────────────────────────────────────────

    /// @notice Register a new identity for the calling wallet.
    /// @dev    ACCESS: Any externally-owned account or contract may call this,
    ///         subject to the constraint that each wallet may hold at most one
    ///         identity (in any lifecycle status).
    ///         The `ipfsCid` string is hashed on-chain to produce `cidHash`;
    ///         the raw string is only emitted in the event.
    /// @param  ipfsCid  The IPFS Content Identifier of the identity document
    ///                  (must be non-empty; all PII lives in this document).
    function registerIdentity(string calldata ipfsCid) external;

    /// @notice Replace the IPFS CID for the calling wallet's identity by
    ///         providing the new raw CID string.  The hash is computed on-chain.
    /// @dev    ACCESS: Identity owner only (msg.sender must equal identity.owner).
    ///         The identity must be in the Active status.
    ///         The new CID must differ from the current CID.
    /// @param  newIpfsCid  The IPFS CID of the updated identity document
    ///                     (must be non-empty and must differ from the current CID).
    function updateIdentity(string calldata newIpfsCid) external;

    /// @notice Replace the on-chain CID hash directly, bypassing string hashing.
    /// @dev    ACCESS: Identity owner only (msg.sender must equal identity.owner).
    ///         Complements updateIdentity(string): use this path when the caller
    ///         has pre-computed the keccak256 hash of the CID off-chain and
    ///         wants to save the on-chain hashing cost.
    ///         The identity must be in the Active status.
    ///         `newCIDHash` must not be bytes32(0).
    ///         The new hash must differ from the currently stored hash.
    /// @param  newCIDHash  keccak256 hash of the new IPFS CID (must be non-zero
    ///                     and must differ from the currently stored hash).
    function updateCIDHash(bytes32 newCIDHash) external;

    // -- State-changing — admin (generic) ─────────────────────────────────────

    /// @notice Transition an identity's lifecycle status.
    /// @dev    ACCESS: REGISTRY_MANAGER_ROLE only.
    ///         Permitted transitions:
    ///           Active    to Suspended  (temporary suspension)
    ///           Active    to Revoked    (permanent revocation)
    ///           Suspended to Active     (re-activation)
    ///           Suspended to Revoked    (escalate to permanent)
    ///           Revoked   to any        NEVER (Revoked is terminal)
    ///         Illegal transitions revert with InvalidStatusTransition.
    /// @param  wallet     The identity owner whose status is being changed.
    /// @param  newStatus  The target lifecycle status.
    function updateStatus(address wallet, IdentityStatus newStatus) external;

    // -- State-changing — admin (semantic) ────────────────────────────────────

    /// @notice Suspend an Active identity.
    /// @dev    ACCESS: REGISTRY_MANAGER_ROLE only.
    ///         Reverts with IdentityNotFound for unregistered wallets.
    ///         Reverts with AlreadySuspended if the identity is already Suspended.
    ///         Reverts with AlreadyRevoked if the identity is already Revoked.
    ///         Emits both IdentityStatusChanged and IdentitySuspended.
    /// @param  wallet  The wallet address of the identity to suspend.
    function suspendIdentity(address wallet) external;

    /// @notice Re-activate a Suspended identity.
    /// @dev    ACCESS: REGISTRY_MANAGER_ROLE only.
    ///         Reverts with IdentityNotFound for unregistered wallets.
    ///         Reverts with IdentityNotActive(wallet, Suspended) if called on
    ///         an Active identity (already active, re-activation is a no-op).
    ///         Reverts with AlreadyRevoked if the identity is Revoked.
    ///         Emits both IdentityStatusChanged and IdentityReactivated.
    /// @param  wallet  The wallet address of the identity to re-activate.
    function reactivateIdentity(address wallet) external;

    /// @notice Permanently revoke an identity.
    /// @dev    ACCESS: REGISTRY_MANAGER_ROLE only.
    ///         Reverts with IdentityNotFound for unregistered wallets.
    ///         Reverts with AlreadyRevoked if the identity is already Revoked.
    ///         Once revoked, no further status transitions are possible and the
    ///         wallet may not re-register.
    ///         Emits both IdentityStatusChanged and IdentityRevoked.
    /// @param  wallet  The wallet address of the identity to revoke.
    function revokeIdentity(address wallet) external;

    // -- Read-only — existence and status ─────────────────────────────────────

    /// @notice Return true if the wallet has a registered identity in any status.
    /// @dev    ACCESS: Unrestricted view.
    ///         Preferred name for downstream contracts (DIDRegistry,
    ///         CredentialManager, ZKPVerifier) to use as an existence guard.
    ///         Equivalent to isRegistered(); both are retained for compatibility.
    /// @param  wallet  The wallet address to check.
    /// @return         True for Active, Suspended, or Revoked identities.
    ///                 False for wallets that have never called registerIdentity().
    function identityExists(address wallet) external view returns (bool);

    /// @notice Return true if the wallet has a registered identity in any status.
    /// @dev    ACCESS: Unrestricted view.
    ///         Original name retained for backward compatibility with v1.0
    ///         callers.  Semantically identical to identityExists().
    /// @param  wallet  The wallet address to check.
    /// @return         True for Active, Suspended, or Revoked identities.
    function isRegistered(address wallet) external view returns (bool);

    /// @notice Return true only if the wallet has an Active identity.
    /// @dev    ACCESS: Unrestricted view.
    ///         Preferred name for downstream contracts to use as an active-status
    ///         guard.  Equivalent to isActive(); both are retained for
    ///         compatibility.  CredentialManager calls this before issuing
    ///         credentials; ZKPVerifier calls this before accepting ZKP proofs.
    /// @param  wallet  The wallet address to check.
    /// @return         True iff the identity exists AND status == Active.
    function isActiveIdentity(address wallet) external view returns (bool);

    /// @notice Return true only if the wallet has an Active identity.
    /// @dev    ACCESS: Unrestricted view.
    ///         Original name retained for backward compatibility with v1.0
    ///         callers.  Semantically identical to isActiveIdentity().
    /// @param  wallet  The wallet address to check.
    /// @return         True iff the identity exists AND status == Active.
    function isActive(address wallet) external view returns (bool);

    /// @notice Return true if the wallet address has never registered an identity,
    ///         and is therefore eligible to call registerIdentity().
    /// @dev    ACCESS: Unrestricted view.
    ///         The React frontend calls this immediately after wallet connection
    ///         to decide whether to render the registration page or the dashboard.
    ///         Returns false for wallets with Active, Suspended, OR Revoked
    ///         identities — a Revoked wallet may not re-register.
    /// @param  wallet  The wallet address to check.
    /// @return         True if the wallet has never registered.
    function canRegister(address wallet) external view returns (bool);

    // -- Read-only — full struct ───────────────────────────────────────────────

    /// @notice Return the complete Identity struct for a given wallet.
    /// @dev    ACCESS: Unrestricted view — any caller may resolve any identity.
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    ///         The returned struct contains no PII; callers must fetch the IPFS
    ///         document at `cidHash` through an off-chain resolver.
    /// @param  wallet  The wallet address to look up.
    /// @return         The full Identity struct (owner, status, createdAt,
    ///                 updatedAt, cidHash).
    function getIdentity(address wallet) external view returns (Identity memory);

    // -- Read-only — granular field getters ───────────────────────────────────

    /// @notice Return only the IdentityStatus for a given wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         Cheaper than getIdentity() when only the status is needed.
    ///         Downstream contracts that need to inspect status without the
    ///         overhead of decoding the full struct should use this function.
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    /// @param  wallet  The wallet address to query.
    /// @return         The current IdentityStatus (Active, Suspended, or Revoked).
    function getIdentityStatus(address wallet) external view returns (IdentityStatus);

    /// @notice Return only the CID hash for a given wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         Off-chain resolvers and the React frontend use this to retrieve
    ///         the cidHash without decoding the full Identity struct.
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    /// @param  wallet  The wallet address to query.
    /// @return         The keccak256 hash of the wallet's current IPFS CID.
    function getCIDHash(address wallet) external view returns (bytes32);

    /// @notice Return only the createdAt timestamp for a given wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    /// @param  wallet  The wallet address to query.
    /// @return         block.timestamp (as uint256) at which the identity was registered.
    function getCreatedAt(address wallet) external view returns (uint256);

    /// @notice Return only the updatedAt timestamp for a given wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    ///         Returns the same value as getCreatedAt() until the first
    ///         updateIdentity() or updateCIDHash() call.
    /// @param  wallet  The wallet address to query.
    /// @return         block.timestamp (as uint256) of the last CID update.
    function getUpdatedAt(address wallet) external view returns (uint256);

    // -- Read-only — composite frontend helpers ────────────────────────────────

    /// @notice Return a lightweight summary tuple for the React dashboard loader.
    /// @dev    ACCESS: Unrestricted view.
    ///         Designed specifically to satisfy the React + ethers.js frontend
    ///         pattern where the dashboard loading screen needs to display
    ///         existence, status, and both timestamps in a single RPC call.
    ///         Does NOT revert for unregistered wallets — returns
    ///         (false, Active, 0, 0) instead, so the frontend can handle the
    ///         "not registered" state without a try/catch wrapper.
    /// @param  wallet     The wallet address to query.
    /// @return exists     True if the wallet has a registered identity.
    /// @return status     The current IdentityStatus (meaningful only if exists == true).
    /// @return createdAt  block.timestamp at registration (0 if not registered).
    /// @return updatedAt  block.timestamp of the last CID update (0 if not registered).
    function getWalletStatusSummary(address wallet)
        external
        view
        returns (
            bool           exists,
            IdentityStatus status,
            uint256        createdAt,
            uint256        updatedAt
        );

    // -- Read-only — counter ───────────────────────────────────────────────────

    /// @notice Return the total number of identities ever successfully registered.
    /// @dev    ACCESS: Unrestricted view.
    ///         The counter increments only on successful registerIdentity() calls
    ///         and never decrements, so it reflects cumulative registrations
    ///         (not the current count of Active identities).
    /// @return The cumulative registration count.
    function getIdentityCount() external view returns (uint256);
}
