// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl}       from "@openzeppelin/contracts/access/AccessControl.sol";
import {INullifierRegistry}  from "./interfaces/INullifierRegistry.sol";

// =============================================================================
//  NullifierRegistry  —  v1.0
//
//  Architecture (ADR-002)
//  ─────────────────────
//  • Single Responsibility: stores nullifiers and nothing else.
//  • Nullifiers are uint256 values derived from the ZK circuit's public signals:
//      V1: Poseidon(holderSecret, credentialHash)
//      V2: Poseidon(holderSecret, credentialHash, electionId)   [Circuit V2]
//
//  • Access Control:
//      DEFAULT_ADMIN_ROLE — grants / revokes VERIFIER_ROLE.
//      VERIFIER_ROLE      — the ONLY callers allowed to call markUsed().
//                           In production this is CredentialVerifier's address.
//                           Separating the role from DEFAULT_ADMIN_ROLE means
//                           a compromised admin key cannot mark nullifiers used
//                           without also holding VERIFIER_ROLE.
//
//  • Storage:
//      _nullifiers maps nullifier → timestamp (0 = unused, >0 = block.timestamp
//      at time of first use). The timestamp enables audit queries.
//
//  • Immutability guarantee:
//      Once a nullifier is marked used it can never be unmarked.
//      markUsed() reverts on duplicate — it never silently no-ops.
//
//  • Gas-efficient storage:
//      A single SSTORE from 0 → timestamp costs ~22,000 gas.
//      A second markUsed() reverts at the SLOAD check (~2,100 gas) before
//      the duplicate SSTORE is ever attempted.
//
//  Future extensibility (ADR-013):
//      When Circuit V2 is deployed, the nullifier formula changes but this
//      contract's interface does not change. The new Poseidon output is still
//      a uint256 and is stored identically.
// =============================================================================

/// @title  NullifierRegistry
/// @notice On-chain replay-protection store for ZK proof nullifiers.
///         Prevents the same ZK proof from being accepted more than once.
/// @author zkIdentity Engineering
/// @custom:version 1.0
/// @custom:adr     ADR-002
contract NullifierRegistry is INullifierRegistry, AccessControl {

    // =========================================================================
    //  ROLES
    // =========================================================================

    /// @notice Role granted exclusively to CredentialVerifier contract(s).
    ///         Only role members may call markUsed().
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");

    // =========================================================================
    //  STATE
    // =========================================================================

    /// @dev nullifier → block.timestamp of first use (0 = never used)
    mapping(uint256 => uint256) private _nullifiers;

    // =========================================================================
    //  CONSTRUCTOR
    // =========================================================================

    /// @param initialAdmin Address granted DEFAULT_ADMIN_ROLE.
    ///                     Should be the deployer EOA initially, then transferred
    ///                     to a Gnosis Safe in Phase 5 (ADR Expert Q6).
    constructor(address initialAdmin) {
        if (initialAdmin == address(0)) revert("NullifierRegistry: zero admin");
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
        // VERIFIER_ROLE is administered by DEFAULT_ADMIN_ROLE (default OZ behaviour).
    }

    // =========================================================================
    //  EXTERNAL — STATE-CHANGING
    // =========================================================================

    /// @inheritdoc INullifierRegistry
    /// @dev ACCESS: VERIFIER_ROLE only.
    ///      CEI: Check (_nullifiers[nullifier] == 0) → Effect (store timestamp)
    ///           → Interaction (emit event). No external calls — CEI trivially safe.
    function markUsed(uint256 nullifier) external onlyRole(VERIFIER_ROLE) {
        // ── Check ────────────────────────────────────────────────────────────
        if (_nullifiers[nullifier] != 0) {
            revert NullifierAlreadyUsed(nullifier);
        }

        // ── Effect ───────────────────────────────────────────────────────────
        _nullifiers[nullifier] = block.timestamp;

        // ── Interaction (event) ───────────────────────────────────────────────
        emit NullifierUsed(nullifier, msg.sender, block.timestamp);
    }

    // =========================================================================
    //  EXTERNAL — READ-ONLY
    // =========================================================================

    /// @inheritdoc INullifierRegistry
    function isUsed(uint256 nullifier) external view returns (bool) {
        return _nullifiers[nullifier] != 0;
    }

    /// @inheritdoc INullifierRegistry
    function usedAt(uint256 nullifier) external view returns (uint256) {
        return _nullifiers[nullifier];
    }
}
