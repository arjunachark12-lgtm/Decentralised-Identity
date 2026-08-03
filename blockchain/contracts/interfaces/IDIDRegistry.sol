// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// =============================================================================
//  IDIDRegistry
//
//  Interface for the DIDRegistry contract.
//  CredentialManager (and any future off-chain resolver) MUST depend on this
//  interface, not the concrete implementation.
//
//  Design rationale: DID string is NOT stored on-chain
//  ────────────────────────────────────────────────────
//  Per the did:ethr specification, the DID is derived deterministically from
//  the subject's Ethereum address:
//
//      did:ethr:<checksummed-EIP-55-address>
//
//  e.g.  did:ethr:0x71C7656EC7ab88b098defB751B7401B5f6d8976F
//
//  Given any `address subject`, the full DID string is computable on-demand
//  with zero on-chain state.  Storing it as a dynamic `string` would cost
//  ~20,000+ gas per registration for no informational gain and would violate
//  Rule 10 (use bytes32 for fixed-size data) and Rule 2 (one source of truth).
//  The concrete implementation exposes `toDIDString(address)` as a pure
//  function for callers that need the canonical string form.
//
//  What DIDRegistry stores (and why)
//  ───────────────────────────────────
//  • docHash   (bytes32) — keccak256 of the IPFS CID of the W3C DID Document.
//               The DID Document (public keys, service endpoints, auth methods)
//               is a SEPARATE IPFS document from IdentityRegistry's identity
//               document (which carries PII).  They update independently.
//  • controller (address) — the key that controls this DID.  Initially equals
//               the subject's wallet, but can be rotated to support enterprise
//               key management and hardware security modules.
//  • deactivated (bool)  — DID deactivation per W3C spec §7.3.  Deactivation
//               is distinct from IdentityRegistry suspension/revocation:
//               - IdentityRegistry.Suspended/Revoked: operational identity status
//               - DID deactivated: the DID Document can no longer be resolved
//               isDIDActive() checks BOTH flags; the concrete contract makes a
//               cross-contract view call to IIdentityRegistry.isActive().
//
//  Struct slot layout (3 slots; `subject` is intentionally omitted):
//      Slot 0: controller(20) + deactivated(1) + createdAt(8) = 29 bytes
//      Slot 1: updatedAt(8)
//      Slot 2: docHash(32)
//
//  Dependency
//  ──────────
//  DIDRegistry depends on IIdentityRegistry.  The concrete contract receives
//  the IdentityRegistry address as a constructor parameter (Rule 3) and calls
//  only `isActive(address)` and `isRegistered(address)` from it — the minimum
//  surface required to gate DID creation and resolution.
// =============================================================================

/// @title  IDIDRegistry
/// @notice Minimum public surface that CredentialManager and off-chain DID
///         resolvers depend on.  Every function here has a concrete counterpart
///         in DIDRegistry.sol.
/// @author Satyam Krishna
interface IDIDRegistry {

    // =========================================================================
    //  STRUCTS
    // =========================================================================

    /// @notice On-chain metadata record for a single DID.
    /// @dev    `subject` (the wallet that owns the DID) is deliberately excluded
    ///         from the struct.  It equals the mapping key and is always known
    ///         to the caller — unlike `controller`, it never changes.  Omitting
    ///         it saves one storage slot versus IdentityRegistry.Identity.
    ///
    ///         Slot layout (see file header for full derivation):
    ///           Slot 0 — controller(20) + deactivated(1) + createdAt(8) = 29 B
    ///           Slot 1 — updatedAt(8)
    ///           Slot 2 — docHash(32)
    struct DIDDocument {
        // ── Slot 0 (29 / 32 bytes used) ───────────────────────────────────
        address controller;   // address that controls this DID; initially == subject
        bool    deactivated;  // true after deactivateDID(); cannot be reversed
        uint64  createdAt;    // block.timestamp when createDID() was called
        // ── Slot 1 (8 / 32 bytes used) ────────────────────────────────────
        uint64  updatedAt;    // block.timestamp of the last DID document update;
                              // equals createdAt until first updateDIDDocument() call
        // ── Slot 2 (32 / 32 bytes used) ───────────────────────────────────
        bytes32 docHash;      // keccak256(abi.encodePacked(didDocCid)) — fingerprint
                              // of the W3C DID Document IPFS CID.  The raw CID
                              // string is emitted in events for off-chain resolvers.
    }

    // =========================================================================
    //  CUSTOM ERRORS  (Rule 5)
    // =========================================================================

    /// @notice Thrown when a wallet that already has a DID attempts to call
    ///         createDID() again.  A wallet may hold at most one DID.
    error DIDAlreadyExists(address subject);

    /// @notice Thrown when a lookup targets a wallet with no DID record.
    error DIDNotFound(address subject);

    /// @notice Thrown when a zero address is supplied where one is not allowed.
    error ZeroAddress();

    /// @notice Thrown when an empty string is passed for the DID Document CID.
    error EmptyDocCid();

    /// @notice Thrown when an operation is attempted on a deactivated DID.
    ///         Deactivation is permanent; no function should silently succeed
    ///         on a deactivated DID.
    error DIDIsDeactivated(address subject);

    /// @notice Thrown when msg.sender is not the DID controller.
    ///         Distinct from IIdentityRegistry.NotIdentityOwner — the controller
    ///         can differ from the original subject after a transferController()
    ///         call, so the frontend must display the correct error message.
    /// @param  caller      The address that attempted the call.
    /// @param  controller  The address that currently controls the DID.
    error NotDIDController(address caller, address controller);

    /// @notice Thrown when createDID() or updateDIDDocument() is called for a
    ///         wallet whose IdentityRegistry entry is not in Active status.
    ///         Deliberately named differently from IIdentityRegistry.IdentityNotActive
    ///         to avoid ABI selector collisions and to surface a distinct,
    ///         actionable error to the frontend ("your identity is not active"
    ///         vs "your DID is not active").
    /// @param  subject  The wallet whose IdentityRegistry record is not Active.
    error IdentityNotEligible(address subject);

    /// @notice Thrown when updateDIDDocument() receives a CID whose keccak256
    ///         hash is identical to the current docHash — a no-op write.
    error DocHashUnchanged(address subject);

    /// @notice Thrown when transferController() is called with the address that
    ///         is already the current controller — a no-op write that would
    ///         waste gas and emit a misleading DIDControllerChanged event.
    /// @param  subject  The subject DID whose controller transfer was attempted.
    error ControllerUnchanged(address subject);

    // =========================================================================
    //  EVENTS  (Rule 6)
    // =========================================================================

    /// @notice Emitted when a new DID is created for a subject wallet.
    /// @param  subject    The wallet that now owns this DID (indexed).
    /// @param  controller The initial DID controller — equals subject at creation
    ///                    (indexed; allows filtering by controller after rotation).
    /// @param  docHash    keccak256 hash of the initial DID Document CID (indexed).
    /// @param  didDocCid  The raw IPFS CID of the W3C DID Document (not indexed;
    ///                    off-chain resolvers use this to fetch the document).
    /// @param  timestamp  block.timestamp at creation.
    event DIDCreated(
        address indexed subject,
        address indexed controller,
        bytes32 indexed docHash,
        string          didDocCid,
        uint256         timestamp
    );

    /// @notice Emitted when the DID Document IPFS reference is replaced.
    /// @param  subject       The subject wallet whose DID document changed (indexed).
    /// @param  oldDocHash    The superseded document hash (indexed; lets listeners
    ///                       detect which IPFS object is no longer authoritative).
    /// @param  newDocHash    The new document hash (indexed).
    /// @param  newDidDocCid  The raw new IPFS CID (for off-chain resolvers).
    /// @param  timestamp     block.timestamp of the update.
    event DIDDocumentUpdated(
        address indexed subject,
        bytes32 indexed oldDocHash,
        bytes32 indexed newDocHash,
        string          newDidDocCid,
        uint256         timestamp
    );

    /// @notice Emitted when the DID controller key is rotated to a new address.
    /// @param  subject        The subject wallet whose DID controller changed (indexed).
    /// @param  oldController  The previous controller (indexed).
    /// @param  newController  The new controller (indexed).
    /// @param  timestamp      block.timestamp of the rotation.
    event DIDControllerChanged(
        address indexed subject,
        address indexed oldController,
        address indexed newController,
        uint256         timestamp
    );

    /// @notice Emitted when a DID is permanently deactivated.
    /// @param  subject        The subject wallet whose DID was deactivated (indexed).
    /// @param  deactivatedBy  The address that called deactivateDID() — either
    ///                        the controller (self-deactivation) or a DID_ADMIN_ROLE
    ///                        holder (admin deactivation).  Indexed for audit queries.
    /// @param  timestamp      block.timestamp of deactivation.
    event DIDDeactivated(
        address indexed subject,
        address indexed deactivatedBy,
        uint256         timestamp
    );

    // =========================================================================
    //  FUNCTIONS
    // =========================================================================

    // ── State-changing ────────────────────────────────────────────────────────

    /// @notice Create a DID for the calling wallet.
    /// @dev    ACCESS: Any EOA or contract whose IdentityRegistry entry has
    ///         status == Active.  Each wallet may create at most one DID.
    ///
    ///         The DID string itself is NOT passed or stored — it is derived
    ///         deterministically by `toDIDString(msg.sender)`.
    ///
    ///         The DID Document CID is a separate IPFS object from the identity
    ///         document CID stored in IdentityRegistry.  It contains the W3C
    ///         DID Document fields: verificationMethod, authentication,
    ///         assertionMethod, service endpoints, etc.
    ///
    ///         ASSUMPTION: Only Active identity holders may create a DID.
    ///         Suspended identities must be re-activated before calling this.
    ///         Confirm if a Suspended identity should be allowed to pre-register
    ///         a DID for use after re-activation.
    ///
    /// @param  didDocCid  IPFS CID of the W3C DID Document for this DID.
    ///                    Must be non-empty.  The raw CID is emitted in the
    ///                    event; only its keccak256 hash is stored on-chain.
    function createDID(string calldata didDocCid) external;

    /// @notice Replace the DID Document IPFS reference for a given subject DID.
    /// @dev    ACCESS: DID controller only (msg.sender == _documents[subject].controller).
    ///         The DID must not be deactivated, and the subject's IdentityRegistry
    ///         entry must be Active.
    ///
    ///         `subject` is taken as an explicit parameter (not derived from
    ///         msg.sender) so that a controller who manages multiple DIDs under
    ///         one signing key — valid per ERC-1056 — can specify which subject's
    ///         document to update without a reverse-index lookup.
    ///
    ///         ASSUMPTION: updateDIDDocument() replaces the entire DID Document
    ///         reference (whole-document replacement, consistent with
    ///         IdentityRegistry.updateIdentity() design — Assumption C confirmed).
    ///         Individual field patches are handled by uploading a new DID
    ///         Document to IPFS and calling this function.
    ///
    /// @param  subject       The wallet address whose DID document is being updated.
    ///                       msg.sender must be the current controller of this DID.
    /// @param  newDidDocCid  IPFS CID of the updated W3C DID Document.
    ///                       Must be non-empty and must differ from the current CID.
    function updateDIDDocument(address subject, string calldata newDidDocCid) external;

    /// @notice Rotate the controller of a given subject DID to a new address.
    /// @dev    ACCESS: Current DID controller only (msg.sender == _documents[subject].controller).
    ///         The DID must not be deactivated.
    ///
    ///         `subject` is taken as an explicit parameter — not derived from
    ///         msg.sender — so that one controller managing multiple DIDs can
    ///         rotate keys on a specific subject without a reverse-index lookup.
    ///         This correctly supports ERC-1056's multi-DID-per-controller model.
    ///
    ///         Controller rotation does NOT require an active IdentityRegistry
    ///         record on the new controller address.  The controller is a key-
    ///         management concept (e.g. rotating to a hardware wallet or multisig)
    ///         and is deliberately decoupled from identity registration.
    ///
    ///         ASSUMPTION G confirmed: no admin override path for key rotation.
    ///         Lost controller key = deactivate DID + out-of-band recovery.
    ///
    /// @param  subject        The wallet address whose DID controller is rotating.
    ///                        msg.sender must be the current controller of this DID.
    /// @param  newController  The new controller address.  Must not be address(0)
    ///                        or the current controller (no-op guard).
    function transferController(address subject, address newController) external;

    /// @notice Permanently deactivate a DID.
    /// @dev    ACCESS: DID controller (self-deactivation) OR DID_ADMIN_ROLE holder
    ///         (administrative deactivation, e.g. following identity revocation).
    ///         Deactivation is irreversible — there is no reactivation path.
    ///
    ///         ASSUMPTION: DIDRegistry does NOT automatically deactivate when
    ///         IdentityRegistry.updateStatus() revokes an identity, because
    ///         creating an automatic callback would introduce a circular dependency
    ///         (IdentityRegistry → DIDRegistry → [IIdentityRegistry back-ref]).
    ///         Instead, an admin calls deactivateDID() manually after revoking
    ///         the identity.  isDIDActive() checks both flags at read time.
    ///         Confirm if an automated coupling is preferred (would require
    ///         IdentityRegistry to be made DID-aware, breaking its independence).
    ///
    /// @param  subject  The wallet whose DID is to be deactivated.
    function deactivateDID(address subject) external;

    // ── Read-only ─────────────────────────────────────────────────────────────

    /// @notice Compute and return the canonical DID string for any address.
    /// @dev    ACCESS: Unrestricted pure computation — no state is read.
    ///         Output format: `did:ethr:0x<40 lowercase hex characters>`.
    ///         The address component is encoded using OpenZeppelin's
    ///         `Strings.toHexString(address)`, which produces lowercase
    ///         hexadecimal — NOT EIP-55 checksummed hex.  Both forms are valid
    ///         did:ethr identifiers per the spec (the method is case-insensitive
    ///         on the address component).  Apply EIP-55 checksumming off-chain
    ///         for display purposes if required.
    ///         This is the ONLY place the DID string is materialised; it is
    ///         never stored.  Frontend, AI fraud-detection, and CredentialManager
    ///         call this when they need the string form for display or logging.
    /// @param  subject  Any Ethereum address.
    /// @return          `did:ethr:0x<40-lowercase-hex-chars>` for that address.
    function toDIDString(address subject) external pure returns (string memory);

    /// @notice Return the full DIDDocument record for a given subject wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         Reverts with DIDNotFound if the subject has never called createDID().
    ///         Note: a non-reverted result does NOT imply the DID is active —
    ///         check the `deactivated` field or call isDIDActive().
    /// @param  subject  The wallet address whose DID document to retrieve.
    /// @return          The full DIDDocument struct (controller, deactivated,
    ///                  createdAt, updatedAt, docHash).
    function resolveDID(address subject) external view returns (DIDDocument memory);

    /// @notice Return true only if the subject has an active, non-deactivated DID
    ///         AND an active IdentityRegistry record.
    /// @dev    ACCESS: Unrestricted view.
    ///         Checks TWO conditions (both must be true):
    ///           1. DID record exists and document.deactivated == false.
    ///           2. IIdentityRegistry.isActive(subject) == true.
    ///         Returns false if either condition fails, without reverting.
    ///         CredentialManager calls this before issuing credentials.
    ///
    ///         ASSUMPTION: A DID is considered inactive if the underlying identity
    ///         is Suspended or Revoked, even if the DID has not been explicitly
    ///         deactivated via deactivateDID().  This avoids credentials being
    ///         issued against a "live" DID record for a suspended identity.
    ///         Confirm if this coupled check is the intended behaviour or if DID
    ///         status should be evaluated independently of IdentityRegistry.
    ///
    /// @param  subject  The wallet address to check.
    /// @return          True iff the DID exists, is not deactivated, AND the
    ///                  corresponding IdentityRegistry entry is Active.
    function isDIDActive(address subject) external view returns (bool);
}
