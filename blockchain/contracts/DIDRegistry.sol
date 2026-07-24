// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl}    from "@openzeppelin/contracts/access/AccessControl.sol";
import {Strings}           from "@openzeppelin/contracts/utils/Strings.sol";
import {IDIDRegistry}      from "./interfaces/IDIDRegistry.sol";
import {IIdentityRegistry} from "./interfaces/IIdentityRegistry.sol";

// =============================================================================
//  DIDRegistry
//
//  Concrete implementation of IDIDRegistry.
//
//  Architecture summary
//  ────────────────────
//  • Depends on IIdentityRegistry (injected at construction, stored as
//    `immutable` to save SLOADs on every cross-contract call).
//  • Single source of truth: the `_documents` mapping keyed by subject (Rule 2).
//    No reverse index.  Controller identity is verified by checking
//    `_documents[subject].controller == msg.sender` directly.  Callers pass
//    `subject` explicitly on every controller-initiated write — this correctly
//    supports ERC-1056's model where one controller key may manage multiple
//    DIDs without any structural constraint (Rule 2 / spec correctness).
//  • DID string is NEVER stored.  `toDIDString(address)` is a pure function
//    producing `did:ethr:0x<lowercase-hex>` per the did:ethr specification.
//    Note: OZ Strings.toHexString(address) produces lowercase hex (not EIP-55
//    checksummed); both forms are valid did:ethr identifiers per the spec.
//  • All external inputs are validated (Rule 7).
//  • Checks-Effects-Interactions order is observed throughout (Rule 8).
//    The only external calls are view calls to IIdentityRegistry.isActive();
//    these are performed in the Checks phase because a view call cannot
//    mutate state and therefore cannot re-enter this contract.
//
//  Why there is no reverse mapping (controller → subject)
//  ──────────────────────────────────────────────────────
//  An earlier design used `mapping(address => address) _controllerToSubject` so
//  that updateDIDDocument() and transferController() could derive the subject
//  from msg.sender without an explicit parameter.  That design is wrong for two
//  independent reasons:
//    1. Rule 2 / sync drift: the controller address is already stored in
//       DIDDocument.controller; a parallel mapping is a second source of truth.
//    2. Spec incompatibility: ERC-1056 explicitly allows one controller to
//       manage multiple DIDs; a single-value mapping would silently orphan the
//       previous entry on every transferController() call to an address already
//       controlling another DID.
//  The fix is to take `subject` as an explicit parameter and check
//  `_documents[subject].controller == msg.sender` — no index required.
//
//  Roles
//  ─────
//  DEFAULT_ADMIN_ROLE  — manages role membership; does not call DID functions.
//  DID_ADMIN_ROLE      — can call deactivateDID() on any subject (admin action
//                        following identity revocation in IdentityRegistry).
//
//  Team notes (locked decisions from interface design session)
//  ───────────────────────────────────────────────────────────
//  • DIDDeactivated is NOT emitted automatically when IdentityRegistry revokes
//    an identity.  Fraud-detection must NOT assume DIDDeactivated follows every
//    IdentityStatusChanged(Revoked) event.  isDIDActive() closes the security
//    gap at read-time; deactivateDID() is the explicit audit-trail action.
//  • "Lost controller key = dead DID" — no admin override for controller
//    rotation (Assumption G confirmed).  Flag to frontend team before the
//    account-recovery flow is designed.
// =============================================================================

/// @title  DIDRegistry
/// @notice Creates and resolves did:ethr Decentralised Identifiers for wallets
///         that have an active entry in the IdentityRegistry.  Stores the
///         W3C DID Document fingerprint, controller address, and deactivation
///         status on-chain; the DID string itself is never stored.
/// @author Satyam Krishna
contract DIDRegistry is IDIDRegistry, AccessControl {

    // =========================================================================
    //  ROLES
    // =========================================================================

    /// @notice Role that can call deactivateDID() on any subject.
    ///         Administered by DEFAULT_ADMIN_ROLE (set in constructor).
    bytes32 public constant DID_ADMIN_ROLE = keccak256("DID_ADMIN_ROLE");

    // =========================================================================
    //  STATE  (Rule 2 — single source of truth)
    // =========================================================================

    /// @dev Injected IdentityRegistry dependency.  `immutable` so every read
    ///      is a compile-time constant rather than a cold SLOAD (~2100 gas
    ///      cold vs free for immutable).
    IIdentityRegistry private immutable _identityRegistry;

    /// @dev Maps subject address → DID document metadata.
    ///      Sentinel for "no DID": `_documents[subject].controller == address(0)`.
    ///      This is the ONLY mapping for DID data — no reverse index exists.
    mapping(address => DIDDocument) private _documents;

    // =========================================================================
    //  ERRORS  (concrete-contract only — not in the interface)
    // =========================================================================

    /// @notice Thrown when updateDIDDocument() receives a CID whose keccak256
    ///         hash equals the stored docHash — a no-op write that would waste
    ///         gas and emit a misleading DIDDocumentUpdated event.
    ///         (ControllerUnchanged is declared in IDIDRegistry and inherited.)

    // =========================================================================
    //  CONSTRUCTOR
    // =========================================================================

    /// @notice Deploy the DIDRegistry and configure access control.
    /// @dev    Both parameters are validated for the zero address (Rule 7).
    ///         Pass a multisig for `initialAdmin` in any non-local environment.
    /// @param  identityRegistry  Address of the deployed IdentityRegistry contract.
    ///                           Stored as immutable; cannot be changed post-deployment.
    /// @param  initialAdmin      Address granted DEFAULT_ADMIN_ROLE and DID_ADMIN_ROLE.
    constructor(address identityRegistry, address initialAdmin) {
        if (identityRegistry == address(0)) revert ZeroAddress();
        if (initialAdmin     == address(0)) revert ZeroAddress();

        _identityRegistry = IIdentityRegistry(identityRegistry);

        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
        _grantRole(DID_ADMIN_ROLE, initialAdmin);
        _setRoleAdmin(DID_ADMIN_ROLE, DEFAULT_ADMIN_ROLE);
    }

    // =========================================================================
    //  MODIFIERS  (Rule 4 — named, not copy-pasted inline)
    // =========================================================================

    /// @dev Reverts with DIDNotFound if `subject` has no DID record.
    ///      Used by resolveDID(), where no controller check is needed.
    modifier onlyDIDExists(address subject) {
        if (_documents[subject].controller == address(0)) revert DIDNotFound(subject);
        _;
    }

    /// @dev Verifies that `subject` has a DID AND that msg.sender is its controller.
    ///      Uses a single storage pointer to avoid two separate SLOADs.
    ///      Access-control modifier for updateDIDDocument() and transferController().
    modifier onlyDIDController(address subject) {
        DIDDocument storage _doc = _documents[subject];
        if (_doc.controller == address(0)) revert DIDNotFound(subject);
        if (_doc.controller != msg.sender) revert NotDIDController(msg.sender, _doc.controller);
        _;
    }

    // =========================================================================
    //  EXTERNAL — STATE-CHANGING
    // =========================================================================

    /// @notice Create a did:ethr DID for the calling wallet.
    ///
    /// @dev    ACCESS: Any wallet whose IdentityRegistry entry has
    ///         status == Active.  Each wallet may hold at most one DID.
    ///         Suspended and Revoked identities are ineligible.
    ///
    ///         The DID string is not stored — derive it any time with
    ///         `toDIDString(msg.sender)`.
    ///
    ///         The `didDocCid` is the IPFS CID of the caller's W3C DID Document
    ///         (distinct from IdentityRegistry's identity document CID, which
    ///         holds PII).  The DID Document contains verificationMethod,
    ///         authentication, assertionMethod, and service endpoint fields.
    ///
    ///         Gas cost: ~65,000–75,000 gas (one mapping write + immutable read
    ///         + cross-contract view call + event).
    ///
    /// @param  didDocCid  IPFS CID of the W3C DID Document.  Must be non-empty.
    function createDID(string calldata didDocCid) external {
        // ── Checks ────────────────────────────────────────────────────────────
        if (bytes(didDocCid).length == 0) revert EmptyDocCid();

        // Existence sentinel: controller == address(0) means no DID exists.
        if (_documents[msg.sender].controller != address(0))
            revert DIDAlreadyExists(msg.sender);

        // Cross-contract view call: safe in Checks phase because view calls
        // cannot mutate state and therefore cannot re-enter this contract.
        // isActiveIdentity() is the canonical v1.1 name; isActive() is the
        // v1.0 alias — using the preferred name for long-term compatibility.
        if (!_identityRegistry.isActiveIdentity(msg.sender))
            revert IdentityNotEligible(msg.sender);

        // ── Effects ───────────────────────────────────────────────────────────
        bytes32 docHash = keccak256(abi.encodePacked(didDocCid));
        uint64  ts      = uint64(block.timestamp);

        _documents[msg.sender] = DIDDocument({
            controller:  msg.sender,  // controller starts as self per did:ethr default
            deactivated: false,
            createdAt:   ts,
            updatedAt:   ts,          // equals createdAt until first updateDIDDocument()
            docHash:     docHash
        });

        // ── Interactions (events) ─────────────────────────────────────────────
        emit DIDCreated(msg.sender, msg.sender, docHash, didDocCid, block.timestamp);
    }

    /// @notice Replace the DID Document IPFS reference for a given subject DID.
    ///
    /// @dev    ACCESS: DID controller only — enforced by `onlyDIDController(subject)`.
    ///         Additionally, the DID must not be deactivated AND the subject's
    ///         IdentityRegistry entry must be Active at the time of update.
    ///
    ///         The deactivated and identity-active checks are business rules
    ///         (not access control), so they appear in the function body after
    ///         the modifier — consistent with the IdentityRegistry pattern.
    ///
    ///         `subject` is explicit so one controller managing multiple DIDs
    ///         can specify which subject's document to update (ERC-1056 §4).
    ///
    /// @param  subject       The wallet address whose DID document is being updated.
    ///                       msg.sender must be the current controller of this DID.
    /// @param  newDidDocCid  IPFS CID of the updated W3C DID Document.
    ///                       Must be non-empty and must differ from the current CID.
    function updateDIDDocument(address subject, string calldata newDidDocCid)
        external
        onlyDIDController(subject)
    {
        // ── Checks ────────────────────────────────────────────────────────────
        // Warm SLOAD — modifier already accessed _documents[subject].
        DIDDocument storage _doc = _documents[subject];

        // Business-rule checks: distinct from access control (Rule 4).
        // IdentityNotEligible and DIDIsDeactivated are distinguishable errors
        // so the frontend can show the correct message (Assumption D confirmed,
        // applied analogously here).
        if (_doc.deactivated) revert DIDIsDeactivated(subject);

        if (bytes(newDidDocCid).length == 0) revert EmptyDocCid();

        // Cross-contract view: the subject's identity must be Active.
        // Using isActiveIdentity() — the canonical v1.1 name.
        if (!_identityRegistry.isActiveIdentity(subject))
            revert IdentityNotEligible(subject);

        bytes32 oldDocHash = _doc.docHash;
        bytes32 newDocHash = keccak256(abi.encodePacked(newDidDocCid));

        // Reject no-op: same hash means the IPFS document has not changed.
        if (newDocHash == oldDocHash) revert DocHashUnchanged(subject);

        // ── Effects ───────────────────────────────────────────────────────────
        _doc.docHash   = newDocHash;
        _doc.updatedAt = uint64(block.timestamp);

        // ── Interactions (events) ─────────────────────────────────────────────
        emit DIDDocumentUpdated(subject, oldDocHash, newDocHash, newDidDocCid, block.timestamp);
    }

    /// @notice Rotate the controller of a given subject DID to a new address.
    ///
    /// @dev    ACCESS: Current DID controller only — enforced by
    ///         `onlyDIDController(subject)`.
    ///         The DID must not be deactivated.
    ///
    ///         `subject` is explicit so one controller key managing multiple
    ///         DIDs can rotate keys on a specific subject (ERC-1056 §4).
    ///         There is no constraint on `newController` already controlling
    ///         other DIDs — ERC-1056 permits this explicitly.
    ///
    ///         ASSUMPTION G confirmed: no admin override path.
    ///         Lost controller key = deactivate DID + out-of-band recovery.
    ///
    /// @param  subject        The wallet address whose DID controller is rotating.
    ///                        msg.sender must be the current controller.
    /// @param  newController  The new controller address.
    ///                        Must not be address(0) or the current controller.
    function transferController(address subject, address newController)
        external
        onlyDIDController(subject)
    {
        // ── Checks ────────────────────────────────────────────────────────────
        // Warm SLOAD — modifier already accessed _documents[subject].
        DIDDocument storage _doc = _documents[subject];

        if (_doc.deactivated)    revert DIDIsDeactivated(subject);
        if (newController == address(0)) revert ZeroAddress();

        // Guard no-op: transferring to the current controller changes nothing.
        // `_doc.controller == msg.sender` is guaranteed by the modifier, so
        // checking `newController == _doc.controller` is equivalent here.
        if (newController == _doc.controller) revert ControllerUnchanged(subject);

        // ── Effects ───────────────────────────────────────────────────────────
        // Simple single-mapping update — no reverse index to maintain.
        _doc.controller = newController;

        // ── Interactions (events) ─────────────────────────────────────────────
        emit DIDControllerChanged(subject, msg.sender, newController, block.timestamp);
    }

    /// @notice Permanently deactivate a DID.
    ///
    /// @dev    ACCESS: The DID's current controller (self-deactivation) OR any
    ///         DID_ADMIN_ROLE holder (administrative deactivation).
    ///         Because the access check is an OR between two unrelated parties,
    ///         it cannot be expressed as a single named modifier; the check is
    ///         in-line but clearly documented (Rule 4 spirit preserved).
    ///
    ///         Deactivation is permanent — there is no reactivation path.
    ///
    ///         DIDDeactivated is NOT emitted automatically when IdentityRegistry
    ///         revokes an identity — see the file-header team note.
    ///
    /// @param  subject  The wallet whose DID is to be deactivated.
    function deactivateDID(address subject) external {
        // ── Checks ────────────────────────────────────────────────────────────
        if (subject == address(0)) revert ZeroAddress();

        DIDDocument storage _doc = _documents[subject];

        if (_doc.controller == address(0)) revert DIDNotFound(subject);
        if (_doc.deactivated)              revert DIDIsDeactivated(subject);

        // Access: controller self-deactivation OR admin-forced deactivation.
        bool isController = (_doc.controller == msg.sender);
        bool isAdmin      = hasRole(DID_ADMIN_ROLE, msg.sender);
        if (!isController && !isAdmin)
            revert NotDIDController(msg.sender, _doc.controller);

        // ── Effects ───────────────────────────────────────────────────────────
        _doc.deactivated = true;

        // ── Interactions (events) ─────────────────────────────────────────────
        emit DIDDeactivated(subject, msg.sender, block.timestamp);
    }

    // =========================================================================
    //  EXTERNAL — READ-ONLY
    // =========================================================================

    /// @notice Compute and return the canonical did:ethr DID string for any address.
    /// @dev    ACCESS: Unrestricted pure computation — zero state reads.
    ///         Output format: `did:ethr:0x<40-lowercase-hex-chars>`.
    ///         Note: OZ Strings.toHexString(address) produces lowercase hex,
    ///         NOT EIP-55 checksummed hex.  Both are valid did:ethr identifiers
    ///         per the spec (DIDs are case-preserving; the method is case-
    ///         insensitive on the address component).  Lowercase is used here
    ///         for gas efficiency — EIP-55 checksumming on-chain requires a
    ///         keccak256 call and character-by-character casing (~3,000 extra
    ///         gas) for no security benefit.  Apply EIP-55 off-chain for display.
    /// @param  subject  Any Ethereum address.
    /// @return          `did:ethr:0x<lowercase-hex-address>` for that address.
    function toDIDString(address subject) external pure returns (string memory) {
        return string(abi.encodePacked("did:ethr:", Strings.toHexString(subject)));
    }

    /// @notice Return the full DIDDocument record for a given subject wallet.
    /// @dev    ACCESS: Unrestricted view.
    ///         Reverts with DIDNotFound if `subject` has never called createDID().
    ///         A successful return does NOT imply the DID is active — inspect
    ///         `deactivated` or call isDIDActive() for the full status check.
    /// @param  subject  The wallet address whose DID document to retrieve.
    /// @return          The DIDDocument struct (controller, deactivated,
    ///                  createdAt, updatedAt, docHash).
    function resolveDID(address subject)
        external
        view
        onlyDIDExists(subject)
        returns (DIDDocument memory)
    {
        return _documents[subject];
    }

    /// @notice Return true only if the subject has an active, non-deactivated DID
    ///         AND an Active IdentityRegistry record.
    /// @dev    ACCESS: Unrestricted view.
    ///         Implements Assumption E read-time coupling:
    ///           1. DID record exists AND deactivated == false.
    ///           2. IIdentityRegistry.isActive(subject) == true.
    ///         Returns false without reverting if either condition fails.
    ///         CredentialManager calls this before issuing credentials.
    /// @param  subject  The wallet address to check.
    /// @return          True iff both conditions above hold simultaneously.
    function isDIDActive(address subject) external view returns (bool) {
        DIDDocument storage _doc = _documents[subject];
        return _doc.controller != address(0)         // DID record exists
            && !_doc.deactivated                      // not explicitly deactivated
            && _identityRegistry.isActive(subject);   // IdentityRegistry status is Active
    }
}
