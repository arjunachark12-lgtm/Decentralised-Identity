// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {IIdentityRegistry} from "./interfaces/IIdentityRegistry.sol";

// =============================================================================
//  IdentityRegistry  —  v1.1
//
//  Concrete implementation of IIdentityRegistry.
//
//  Architecture summary
//  ────────────────────
//  • Single Responsibility: this contract ONLY manages identity lifecycle
//    (registration, CID updates, status transitions).  It does NOT create DIDs,
//    issue credentials, verify credentials, perform ZKP verification, or upload
//    files to IPFS.  Those responsibilities belong exclusively to their
//    respective contracts (DIDRegistry, CredentialManager, ZKPVerifier).
//
//  • Single source of truth: the `_identities` mapping.  No parallel arrays,
//    no duplicate counters — `_totalIdentities` is the only counter and is
//    incremented exactly once per successful registration.
//
//  • Access control via OpenZeppelin AccessControl.  Two roles:
//      DEFAULT_ADMIN_ROLE     — manages role membership (grant/revoke).
//      REGISTRY_MANAGER_ROLE  — calls status-changing functions; keeps
//                               operational power separate from administrative
//                               power so a multisig can hold admin while a
//                               hot key holds manager.
//
//  • All external inputs are validated before state is mutated (Rule 7).
//    See registerIdentity() for the note on why `cidHash == bytes32(0)` is
//    not a reachable state via the string path.
//
//  • Checks-Effects-Interactions (CEI) order is observed throughout (Rule 8).
//    This contract makes no external calls; CEI is therefore trivially
//    satisfied, but the pattern is still followed explicitly for auditability.
//
//  • All private storage is accessed exclusively through named view functions.
//    No storage variable is exposed directly.  This keeps the read surface
//    stable so the frontend and downstream contracts are insulated from
//    future storage layout changes.
//
//  v1.1 additions over v1.0
//  ─────────────────────────
//  • updateCIDHash(bytes32)         — direct bytes32 CID hash update path.
//  • suspendIdentity(address)       — semantic suspension wrapper.
//  • reactivateIdentity(address)    — semantic re-activation wrapper.
//  • revokeIdentity(address)        — semantic revocation wrapper.
//  • identityExists(address)        — explicit existence check alias.
//  • isActiveIdentity(address)      — explicit active-status alias.
//  • canRegister(address)           — pre-registration eligibility check.
//  • getIdentityStatus(address)     — granular status getter.
//  • getCIDHash(address)            — granular CID hash getter.
//  • getCreatedAt(address)          — granular creation timestamp getter.
//  • getUpdatedAt(address)          — granular update timestamp getter.
//  • getWalletStatusSummary(address) — composite frontend dashboard getter.
//  • getIdentityCount()             — cumulative registration counter.
//  • _totalIdentities counter       — single source, incremented on register.
//  • New events: CIDHashUpdated, IdentitySuspended, IdentityReactivated,
//                IdentityRevoked.
//  • New errors: InvalidCIDHash, AlreadySuspended, AlreadyRevoked,
//                UnauthorizedCaller, CidUnchanged (concrete-only).
//
//  Future integration notes
//  ─────────────────────────
//  • DIDRegistry.sol   — call identityExists() or isActiveIdentity() before
//                        creating a DID.
//  • CredentialManager.sol — call isActiveIdentity() before issuing credentials.
//  • ZKPVerifier.sol   — call isActiveIdentity() before accepting ZKP proofs.
//  None of the above require modifications to this contract.
// =============================================================================

/// @title  IdentityRegistry
/// @notice Core on-chain registry for digital identities in the AI-Enabled
///         Blockchain-Based Unified Digital Identity Management System.
///         Stores a content-addressed fingerprint (keccak256 of the IPFS CID)
///         per wallet and manages the identity lifecycle (Active / Suspended /
///         Revoked).  All personally identifiable information lives exclusively
///         in the IPFS document the CID references.
///         This contract is the ONLY authoritative source of identity lifecycle
///         state in the system; no other contract may modify it.
/// @author Satyam Krishna
/// @custom:version 1.1
contract IdentityRegistry is IIdentityRegistry, AccessControl {

    // =========================================================================
    //  ROLES
    // =========================================================================

    /// @notice Role that can call updateStatus(), suspendIdentity(),
    ///         reactivateIdentity(), and revokeIdentity().
    ///         Administered by DEFAULT_ADMIN_ROLE (configured in constructor).
    ///         Intended to be held by an operations multisig or a hot-key EOA
    ///         that is separate from the deployer key, so that administrative
    ///         power (role management) and operational power (status changes)
    ///         are held by different key-holders.
    bytes32 public constant REGISTRY_MANAGER_ROLE =
        keccak256("REGISTRY_MANAGER_ROLE");

    // =========================================================================
    //  STATE
    // =========================================================================

    /// @dev  Maps each wallet address to its Identity record.
    ///       Sentinel for "not registered": `_identities[wallet].owner == address(0)`.
    ///       The zero address can never register (the constructor guard prevents
    ///       address(0) from holding admin; registerIdentity validates
    ///       AlreadyRegistered before writing, and msg.sender is never address(0)).
    ///       Deliberately private — all external reads go through named view
    ///       functions, keeping the read surface stable across storage upgrades.
    mapping(address => Identity) private _identities;

    /// @dev  Cumulative count of successfully registered identities.
    ///       Incremented atomically inside registerIdentity().
    ///       Never decremented — reflects total registrations, not active count.
    ///       Private; exposed exclusively through getIdentityCount().
    uint256 private _totalIdentities;

    // =========================================================================
    //  ERRORS  (concrete-contract only — not exposed in the interface)
    // =========================================================================

    /// @notice Thrown by updateIdentity() when the caller submits a CID whose
    ///         keccak256 hash is identical to the one already on record.
    ///         Prevents gas-wasting no-op writes and misleading IdentityUpdated
    ///         events with identical old/new hashes.
    error CidUnchanged(address wallet);

    // =========================================================================
    //  CONSTRUCTOR
    // =========================================================================

    /// @notice Deploy the registry and configure initial access control.
    /// @dev    The `initialAdmin` receives both DEFAULT_ADMIN_ROLE and
    ///         REGISTRY_MANAGER_ROLE.  Pass a multisig address in production
    ///         rather than a raw deployer EOA; the deployer key can be rotated
    ///         out after deployment via AccessControl's role-transfer functions.
    ///         REGISTRY_MANAGER_ROLE is administered by DEFAULT_ADMIN_ROLE so
    ///         only admins can grant or revoke the manager role.
    /// @param  initialAdmin Address granted admin and manager roles on deploy.
    ///                      Must not be the zero address.
    constructor(address initialAdmin) {
        if (initialAdmin == address(0)) revert ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
        _grantRole(REGISTRY_MANAGER_ROLE, initialAdmin);
        _setRoleAdmin(REGISTRY_MANAGER_ROLE, DEFAULT_ADMIN_ROLE);
    }

    // =========================================================================
    //  MODIFIERS
    // =========================================================================

    /// @dev  Reverts with IdentityNotFound if `wallet` has no registered record.
    ///       Used as a guard by view functions and admin functions where
    ///       ownership is not relevant, only existence is.
    ///       A zero address passes through to IdentityNotFound(address(0)) —
    ///       intentional: the zero address can never register, so it is
    ///       indistinguishable from any other unregistered address.
    modifier onlyRegistered(address wallet) {
        if (_identities[wallet].owner == address(0))
            revert IdentityNotFound(wallet);
        _;
    }

    /// @dev  Reverts if `wallet` is not registered OR if msg.sender is not the
    ///       identity owner.  Access-control modifier for owner-only mutations.
    ///       Uses a single storage pointer so both checks pay only one cold SLOAD.
    modifier onlyIdentityOwner(address wallet) {
        Identity storage _id = _identities[wallet];
        if (_id.owner == address(0)) revert IdentityNotFound(wallet);
        if (_id.owner != msg.sender)  revert NotIdentityOwner(msg.sender, _id.owner);
        _;
    }

    // =========================================================================
    //  EXTERNAL — STATE-CHANGING — OWNER
    // =========================================================================

    /// @notice Register a new digital identity for the calling wallet.
    ///
    /// @dev    ACCESS: Any EOA or contract may call this once per wallet address.
    ///         A wallet that already has an identity in ANY status (Active,
    ///         Suspended, or Revoked) cannot re-register — Revoked is terminal.
    ///
    ///         CID hashing note: `keccak256(abi.encodePacked(""))` evaluates to
    ///         0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470,
    ///         never to bytes32(0).  The `EmptyCid()` guard fires on
    ///         `bytes(ipfsCid).length == 0` BEFORE the hash is computed, so
    ///         bytes32(0) can never reach storage through this path.
    ///
    ///         Counter: `_totalIdentities` is incremented exactly once here,
    ///         atomically within the same transaction as the struct write.
    ///
    ///         Gas cost: ~85,000–95,000 gas (3 storage slot writes + counter
    ///         write + event).
    ///
    /// @param  ipfsCid  IPFS Content Identifier of the identity document.
    ///                  Must be non-empty.  All PII lives in this document.
    ///                  The raw string is emitted in the event; only its
    ///                  keccak256 hash is stored on-chain.
    function registerIdentity(string calldata ipfsCid) external {
        // -- Checks ──────────────────────────────────────────────────────────
        if (bytes(ipfsCid).length == 0)
            revert EmptyCid();

        // `owner == address(0)` is the "not registered" sentinel.
        // Covers Active, Suspended, and Revoked wallets — all cannot re-register.
        if (_identities[msg.sender].owner != address(0))
            revert AlreadyRegistered(msg.sender);

        // -- Effects ─────────────────────────────────────────────────────────
        bytes32 cidHash = keccak256(abi.encodePacked(ipfsCid));
        uint64  ts      = uint64(block.timestamp);

        // Single struct assignment writes all slots atomically in one transaction.
        // More readable than field-by-field assignment with equivalent gas cost.
        _identities[msg.sender] = Identity({
            owner:     msg.sender,
            status:    IdentityStatus.Active,
            createdAt: ts,
            updatedAt: ts,
            cidHash:   cidHash
        });

        // Increment the cumulative registration counter.
        // Unchecked: uint256 overflow requires ~1.8 × 10^19 registrations —
        // infeasible in any realistic deployment horizon.
        unchecked { ++_totalIdentities; }

        // -- Interactions (events) ────────────────────────────────────────────
        emit IdentityRegistered(msg.sender, cidHash, ipfsCid, block.timestamp);
    }

    /// @notice Replace the IPFS CID for the calling wallet's identity by
    ///         providing the new raw CID string.  The hash is computed on-chain.
    ///
    /// @dev    ACCESS: Identity owner only (msg.sender == identity.owner),
    ///         enforced by the `onlyIdentityOwner` modifier.
    ///         The identity must additionally be in the Active status; a
    ///         Suspended identity must be re-activated by an admin before the
    ///         owner can update their document.  This is a business rule check
    ///         (not an access-control check) so it lives in the function body
    ///         rather than a second modifier, to avoid a duplicate storage read
    ///         (the modifier already loaded `_identities[msg.sender]`).
    ///
    ///         updateIdentity() changes only the CID reference.  All identity
    ///         attribute changes require uploading a new IPFS document and
    ///         calling this function — whole-document replacement.
    ///
    ///         ASSUMPTION: `updatedAt` tracks CID changes only.  Status
    ///         transitions are auditable via the IdentityStatusChanged event
    ///         (which carries its own timestamp) rather than a separate
    ///         `statusChangedAt` field, keeping the struct at 3 slots.
    ///
    /// @param  newIpfsCid  IPFS CID of the updated identity document.
    ///                     Must be non-empty and must differ from the current CID.
    function updateIdentity(string calldata newIpfsCid)
        external
        onlyIdentityOwner(msg.sender)
    {
        // -- Checks ──────────────────────────────────────────────────────────
        if (bytes(newIpfsCid).length == 0) revert EmptyCid();

        // The modifier confirmed registration; this SLOAD hits a warm slot
        // (EIP-2929, 100 gas) rather than a cold one (2100 gas).
        Identity storage _id = _identities[msg.sender];

        // Active-status check: business rule, not access control.
        // IdentityNotActive is distinguishable from NotIdentityOwner so the
        // frontend can surface the correct error message.
        if (_id.status != IdentityStatus.Active)
            revert IdentityNotActive(msg.sender, _id.status);

        bytes32 oldCidHash = _id.cidHash;
        bytes32 newCidHash = keccak256(abi.encodePacked(newIpfsCid));

        // Reject no-op updates: same CID hash means the IPFS document has not
        // changed.  Prevents misleading events and wastes ~5k gas on a
        // pointless SSTORE if allowed through.
        if (newCidHash == oldCidHash) revert CidUnchanged(msg.sender);

        // -- Effects ─────────────────────────────────────────────────────────
        _id.cidHash   = newCidHash;
        _id.updatedAt = uint64(block.timestamp);

        // -- Interactions (events) ────────────────────────────────────────────
        emit IdentityUpdated(msg.sender, oldCidHash, newCidHash, newIpfsCid, block.timestamp);
    }

    /// @notice Replace the on-chain CID hash directly, bypassing string hashing.
    ///
    /// @dev    ACCESS: Identity owner only (msg.sender == identity.owner),
    ///         enforced by the `onlyIdentityOwner` modifier.
    ///         Complements updateIdentity(string): use this path when the caller
    ///         has pre-computed the keccak256 hash of the CID off-chain (e.g.
    ///         via ethers.js `keccak256`) and wants to save the on-chain hashing
    ///         cost.  The two functions are equivalent in effect; choice of path
    ///         is a gas/convenience trade-off left to the caller.
    ///
    ///         The identity must be in the Active status.
    ///         `newCIDHash` must not be bytes32(0) — the zero hash is reserved
    ///         as the "not registered" sentinel and must never reach storage.
    ///         The new hash must differ from the currently stored hash.
    ///
    ///         Emits CIDHashUpdated (not IdentityUpdated) so off-chain listeners
    ///         can distinguish the two update paths in their event subscriptions.
    ///
    /// @param  newCIDHash  keccak256 hash of the new IPFS CID.
    ///                     Must be non-zero and must differ from the current hash.
    function updateCIDHash(bytes32 newCIDHash)
        external
        onlyIdentityOwner(msg.sender)
    {
        // -- Checks ──────────────────────────────────────────────────────────
        // Reject the zero hash: it is the storage sentinel for "not registered"
        // and must never be written through this path.
        if (newCIDHash == bytes32(0)) revert InvalidCIDHash();

        Identity storage _id = _identities[msg.sender];

        // Active-status check: same business rule as updateIdentity().
        if (_id.status != IdentityStatus.Active)
            revert IdentityNotActive(msg.sender, _id.status);

        bytes32 oldCIDHash = _id.cidHash;

        // Reject no-op updates: identical hash means no document change occurred.
        if (newCIDHash == oldCIDHash) revert InvalidCIDHash();

        // -- Effects ─────────────────────────────────────────────────────────
        _id.cidHash   = newCIDHash;
        _id.updatedAt = uint64(block.timestamp);

        // -- Interactions (events) ────────────────────────────────────────────
        emit CIDHashUpdated(msg.sender, oldCIDHash, newCIDHash, block.timestamp);
    }

    // =========================================================================
    //  EXTERNAL — STATE-CHANGING — ADMIN (GENERIC)
    // =========================================================================

    /// @notice Transition an identity's lifecycle status.
    ///
    /// @dev    ACCESS: REGISTRY_MANAGER_ROLE only.
    ///         DEFAULT_ADMIN_ROLE is intentionally excluded from direct
    ///         updateStatus() calls; admins grant/revoke the manager role
    ///         instead of performing operational actions themselves.
    ///
    ///         Permitted transitions (any other combination reverts):
    ///           Active    to Suspended   reversible suspension
    ///           Active    to Revoked     permanent revocation
    ///           Suspended to Active      re-activation after review
    ///           Suspended to Revoked     escalation to permanent
    ///           Revoked   to any         NEVER — Revoked is terminal
    ///           X         to X           NEVER — same-status is a no-op and
    ///                                    likely an admin mistake; always reverts
    ///
    ///         Both `wallet` and the registered owner are emitted in the event
    ///         (they are the same address in the current design, but this makes
    ///         the audit trail unambiguous).
    ///
    /// @param  wallet     The wallet whose identity status is to be changed.
    ///                    The zero address and unregistered addresses both revert
    ///                    via IdentityNotFound.
    /// @param  newStatus  The target lifecycle status.
    function updateStatus(address wallet, IdentityStatus newStatus)
        external
        onlyRole(REGISTRY_MANAGER_ROLE)
        onlyRegistered(wallet)
    {
        // -- Checks ──────────────────────────────────────────────────────────
        Identity storage _id = _identities[wallet];
        IdentityStatus currentStatus = _id.status;

        // Same-to-same transition is always illegal — treat as an admin error.
        if (currentStatus == newStatus)
            revert InvalidStatusTransition(wallet, currentStatus, newStatus);

        // Revoked is terminal; any transition away from it is illegal.
        if (currentStatus == IdentityStatus.Revoked)
            revert InvalidStatusTransition(wallet, currentStatus, newStatus);

        // -- Effects ─────────────────────────────────────────────────────────
        // updatedAt is intentionally NOT updated here — see ASSUMPTION note in
        // updateIdentity() NatSpec.  Status changes are auditable via the event.
        _id.status = newStatus;

        // -- Interactions (events) ────────────────────────────────────────────
        emit IdentityStatusChanged(wallet, currentStatus, newStatus, block.timestamp);
    }

    // =========================================================================
    //  EXTERNAL — STATE-CHANGING — ADMIN (SEMANTIC WRAPPERS)
    // =========================================================================

    /// @notice Suspend an Active identity.
    ///
    /// @dev    ACCESS: REGISTRY_MANAGER_ROLE only.
    ///         Semantic wrapper around updateStatus(wallet, Suspended).
    ///         Provides named, specific errors (AlreadySuspended, AlreadyRevoked)
    ///         instead of the generic InvalidStatusTransition, giving the
    ///         frontend and monitoring tools a clearer signal.
    ///         Emits both IdentityStatusChanged and IdentitySuspended so
    ///         subscribers can filter on either the generic or the specific topic.
    ///
    ///         Revert conditions:
    ///           IdentityNotFound(wallet)   — wallet has never registered.
    ///           AlreadySuspended(wallet)   — identity is already Suspended.
    ///           AlreadyRevoked(wallet)     — identity is already Revoked (terminal).
    ///
    /// @param  wallet  The wallet address of the identity to suspend.
    function suspendIdentity(address wallet)
        external
        onlyRole(REGISTRY_MANAGER_ROLE)
        onlyRegistered(wallet)
    {
        // -- Checks ──────────────────────────────────────────────────────────
        Identity storage _id = _identities[wallet];
        IdentityStatus   current = _id.status;

        if (current == IdentityStatus.Suspended) revert AlreadySuspended(wallet);
        if (current == IdentityStatus.Revoked)   revert AlreadyRevoked(wallet);

        // -- Effects ─────────────────────────────────────────────────────────
        _id.status = IdentityStatus.Suspended;

        // -- Interactions (events) ────────────────────────────────────────────
        emit IdentityStatusChanged(wallet, current, IdentityStatus.Suspended, block.timestamp);
        emit IdentitySuspended(wallet, block.timestamp);
    }

    /// @notice Re-activate a Suspended identity.
    ///
    /// @dev    ACCESS: REGISTRY_MANAGER_ROLE only.
    ///         Semantic wrapper that transitions Suspended to Active.
    ///         Emits both IdentityStatusChanged and IdentityReactivated.
    ///
    ///         Revert conditions:
    ///           IdentityNotFound(wallet)   — wallet has never registered.
    ///           AlreadyRevoked(wallet)     — Revoked is terminal.
    ///           IdentityNotActive(wallet, current) — identity is currently
    ///               Active (already active; re-activation would be a no-op).
    ///               Note: IdentityNotActive here means "not in a state that
    ///               can be re-activated", i.e. the identity is not Suspended.
    ///
    /// @param  wallet  The wallet address of the identity to re-activate.
    function reactivateIdentity(address wallet)
        external
        onlyRole(REGISTRY_MANAGER_ROLE)
        onlyRegistered(wallet)
    {
        // -- Checks ──────────────────────────────────────────────────────────
        Identity storage _id = _identities[wallet];
        IdentityStatus   current = _id.status;

        // Revoked is terminal — must check before the Suspended check.
        if (current == IdentityStatus.Revoked) revert AlreadyRevoked(wallet);

        // Can only re-activate a Suspended identity.  Calling this on an
        // Active identity is an admin error (the identity is ALREADY active).
        // InvalidStatusTransition reads correctly here: "cannot transition
        // wallet from Active (or any non-Suspended state) to Active."
        if (current != IdentityStatus.Suspended)
            revert InvalidStatusTransition(wallet, current, IdentityStatus.Active);

        // -- Effects ─────────────────────────────────────────────────────────
        _id.status = IdentityStatus.Active;

        // -- Interactions (events) ────────────────────────────────────────────
        emit IdentityStatusChanged(wallet, current, IdentityStatus.Active, block.timestamp);
        emit IdentityReactivated(wallet, block.timestamp);
    }

    /// @notice Permanently revoke an identity.
    ///
    /// @dev    ACCESS: REGISTRY_MANAGER_ROLE only.
    ///         Revoked is a terminal state.  Once this function succeeds, no
    ///         further status transitions are possible for this wallet and
    ///         the wallet may not call registerIdentity() again.
    ///         Emits both IdentityStatusChanged and IdentityRevoked.
    ///
    ///         Revert conditions:
    ///           IdentityNotFound(wallet)  — wallet has never registered.
    ///           AlreadyRevoked(wallet)    — identity is already Revoked.
    ///
    /// @param  wallet  The wallet address of the identity to permanently revoke.
    function revokeIdentity(address wallet)
        external
        onlyRole(REGISTRY_MANAGER_ROLE)
        onlyRegistered(wallet)
    {
        // -- Checks ──────────────────────────────────────────────────────────
        Identity storage _id = _identities[wallet];
        IdentityStatus   current = _id.status;

        if (current == IdentityStatus.Revoked) revert AlreadyRevoked(wallet);

        // -- Effects ─────────────────────────────────────────────────────────
        _id.status = IdentityStatus.Revoked;

        // -- Interactions (events) ────────────────────────────────────────────
        emit IdentityStatusChanged(wallet, current, IdentityStatus.Revoked, block.timestamp);
        emit IdentityRevoked(wallet, block.timestamp);
    }

    // =========================================================================
    //  EXTERNAL — READ-ONLY — EXISTENCE AND STATUS
    // =========================================================================

    /// @notice Return true if the wallet has a registered identity in any status.
    /// @dev    ACCESS: Unrestricted view.
    ///         Preferred name for downstream contracts (DIDRegistry,
    ///         CredentialManager, ZKPVerifier) to use as an existence guard.
    ///         Semantically identical to isRegistered(); both are implemented
    ///         for compatibility.  O(1) single-slot read.
    /// @param  wallet  The wallet address to check.
    /// @return         True for Active, Suspended, or Revoked identities.
    ///                 False for wallets that have never called registerIdentity().
    function identityExists(address wallet) external view returns (bool) {
        return _identities[wallet].owner != address(0);
    }

    /// @notice Return true if the wallet has a registered identity in any status.
    /// @dev    ACCESS: Unrestricted view.
    ///         Original v1.0 name retained for backward compatibility.
    ///         Semantically identical to identityExists().
    /// @param  wallet  The wallet address to check.
    /// @return         True for Active, Suspended, or Revoked identities.
    function isRegistered(address wallet) external view returns (bool) {
        return _identities[wallet].owner != address(0);
    }

    /// @notice Return true only if the wallet has an Active identity.
    /// @dev    ACCESS: Unrestricted view.
    ///         Preferred name for downstream contracts to use as an active-status
    ///         guard.  Combines the existence check and the status check in one
    ///         storage read.  Semantically identical to isActive().
    /// @param  wallet  The wallet address to check.
    /// @return         True iff the identity exists AND status == Active.
    ///                 False for unregistered, Suspended, and Revoked wallets.
    function isActiveIdentity(address wallet) external view returns (bool) {
        Identity storage _id = _identities[wallet];
        return _id.owner != address(0) && _id.status == IdentityStatus.Active;
    }

    /// @notice Return true only if the wallet has an Active identity.
    /// @dev    ACCESS: Unrestricted view.
    ///         Original v1.0 name retained for backward compatibility.
    ///         Semantically identical to isActiveIdentity().
    /// @param  wallet  The wallet address to check.
    /// @return         True iff the identity exists AND status == Active.
    function isActive(address wallet) external view returns (bool) {
        Identity storage _id = _identities[wallet];
        return _id.owner != address(0) && _id.status == IdentityStatus.Active;
    }

    /// @notice Return true if the wallet address has never registered an identity,
    ///         and is therefore eligible to call registerIdentity().
    /// @dev    ACCESS: Unrestricted view.
    ///         The React frontend calls this immediately after MetaMask wallet
    ///         connection to decide whether to render the registration form or
    ///         redirect to the dashboard.  Returns false for any wallet that
    ///         already has an identity in ANY status (Active, Suspended, or
    ///         Revoked) because Revoked wallets may not re-register.
    /// @param  wallet  The wallet address to check.
    /// @return         True if the wallet has never registered.
    function canRegister(address wallet) external view returns (bool) {
        return _identities[wallet].owner == address(0);
    }

    // =========================================================================
    //  EXTERNAL — READ-ONLY — FULL STRUCT
    // =========================================================================

    /// @notice Return the complete Identity struct for a given wallet.
    /// @dev    ACCESS: Unrestricted view — any caller may resolve any identity.
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    ///         The struct contains no PII.  Callers needing the actual identity
    ///         document must fetch the IPFS content at the CID corresponding to
    ///         `cidHash` through an off-chain resolver.
    /// @param  wallet  The wallet address to look up.
    /// @return         The full Identity struct (owner, status, createdAt,
    ///                 updatedAt, cidHash).
    function getIdentity(address wallet)
        external
        view
        onlyRegistered(wallet)
        returns (Identity memory)
    {
        return _identities[wallet];
    }

    // =========================================================================
    //  EXTERNAL — READ-ONLY — GRANULAR FIELD GETTERS
    // =========================================================================

    /// @notice Return only the IdentityStatus for a given wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         Cheaper than getIdentity() when only the status is needed —
    ///         avoids copying the full struct into memory.  Downstream contracts
    ///         (e.g. a future ZKPVerifier.sol) that need to inspect status for
    ///         access control should prefer this over getIdentity().
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    /// @param  wallet  The wallet address to query.
    /// @return         The current IdentityStatus (Active, Suspended, or Revoked).
    function getIdentityStatus(address wallet)
        external
        view
        onlyRegistered(wallet)
        returns (IdentityStatus)
    {
        return _identities[wallet].status;
    }

    /// @notice Return only the CID hash for a given wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         Off-chain resolvers and the React frontend use this to retrieve
    ///         the IPFS content identifier without decoding the full struct.
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    /// @param  wallet  The wallet address to query.
    /// @return         The keccak256 hash of the wallet's current IPFS CID.
    function getCIDHash(address wallet)
        external
        view
        onlyRegistered(wallet)
        returns (bytes32)
    {
        return _identities[wallet].cidHash;
    }

    /// @notice Return only the createdAt timestamp for a given wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         The timestamp is stored as uint64 internally (3-slot struct
    ///         optimisation) but returned as uint256 for ABI compatibility with
    ///         ethers.js, which represents Solidity timestamps as BigNumber.
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    /// @param  wallet  The wallet address to query.
    /// @return         block.timestamp (as uint256) at which the identity was registered.
    function getCreatedAt(address wallet)
        external
        view
        onlyRegistered(wallet)
        returns (uint256)
    {
        return uint256(_identities[wallet].createdAt);
    }

    /// @notice Return only the updatedAt timestamp for a given wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         Returns the same value as getCreatedAt() until the first
    ///         updateIdentity() or updateCIDHash() call modifies the CID.
    ///         Status transitions (suspend/reactivate/revoke) do NOT update
    ///         this field; they are auditable via IdentityStatusChanged events.
    ///         Reverts with IdentityNotFound if the wallet has never registered.
    /// @param  wallet  The wallet address to query.
    /// @return         block.timestamp (as uint256) of the last CID update.
    function getUpdatedAt(address wallet)
        external
        view
        onlyRegistered(wallet)
        returns (uint256)
    {
        return uint256(_identities[wallet].updatedAt);
    }

    // =========================================================================
    //  EXTERNAL — READ-ONLY — COMPOSITE FRONTEND HELPERS
    // =========================================================================

    /// @notice Return a lightweight summary tuple for the React dashboard loader.
    ///
    /// @dev    ACCESS: Unrestricted view.
    ///         Designed specifically to satisfy the React + ethers.js frontend
    ///         pattern where the dashboard loading screen (called immediately
    ///         after MetaMask connects) needs existence, status, and both
    ///         timestamps in a single eth_call round-trip.
    ///
    ///         Unlike getIdentity(), this function does NOT revert for
    ///         unregistered wallets.  Instead it returns (false, Active, 0, 0),
    ///         allowing the frontend to handle the "not registered" state
    ///         without a try/catch wrapper in the React hook.  The Active enum
    ///         value in the unregistered case is a zero-value default and should
    ///         be ignored by the frontend when `exists` is false.
    ///
    ///         Typical frontend usage (ethers.js):
    ///           const [exists, status, createdAt, updatedAt] =
    ///               await registry.getWalletStatusSummary(walletAddress);
    ///           if (!exists) { navigate("/register"); return; }
    ///           renderDashboard({ status, createdAt, updatedAt });
    ///
    /// @param  wallet     The wallet address to query.
    /// @return exists     True if the wallet has a registered identity.
    /// @return status     The current IdentityStatus (meaningful only when exists is true).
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
        )
    {
        Identity storage _id = _identities[wallet];

        // Check existence via the sentinel field without reverting.
        if (_id.owner == address(0)) {
            // Return safe zero defaults for unregistered wallets.
            return (false, IdentityStatus.Active, 0, 0);
        }

        return (
            true,
            _id.status,
            uint256(_id.createdAt),
            uint256(_id.updatedAt)
        );
    }

    // =========================================================================
    //  EXTERNAL — READ-ONLY — COUNTER
    // =========================================================================

    /// @notice Return the total number of identities ever successfully registered.
    /// @dev    ACCESS: Unrestricted view.
    ///         The counter increments only on successful registerIdentity() calls
    ///         and never decrements, so it reflects cumulative registrations
    ///         (not the current count of Active identities).  Use this for
    ///         analytics and admin dashboards; do NOT use it to iterate over
    ///         identities (the mapping has no enumerable index).
    /// @return The cumulative registration count.
    function getIdentityCount() external view returns (uint256) {
        return _totalIdentities;
    }
}
