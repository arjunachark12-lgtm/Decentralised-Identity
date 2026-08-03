// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title  INullifierRegistry
/// @notice Interface for the nullifier replay-protection registry.
///
/// @dev    The nullifier is a public signal computed by the ZK circuit:
///           V1: Poseidon(holderSecret, credentialHash)
///           V2: Poseidon(holderSecret, credentialHash, electionId)
///
///         Only a caller holding VERIFIER_ROLE may mark a nullifier as used.
///         This prevents any external contract or EOA from pre-burning nullifiers.
///
/// @custom:security-note  Once a nullifier is marked used it can never be
///                        unmarked. This is by design — nullifiers are a
///                        one-way ratchet that prevents replay attacks.
interface INullifierRegistry {

    // =========================================================================
    //  EVENTS
    // =========================================================================

    /// @notice Emitted when a nullifier is stored for the first time.
    /// @param nullifier   The uint256 nullifier public signal.
    /// @param verifier    The contract that marked it used (CredentialVerifier).
    /// @param timestamp   Block timestamp at the time of use.
    event NullifierUsed(
        uint256 indexed nullifier,
        address indexed verifier,
        uint256 timestamp
    );

    // =========================================================================
    //  CUSTOM ERRORS
    // =========================================================================

    /// @notice Thrown when `markUsed` is called for an already-used nullifier.
    error NullifierAlreadyUsed(uint256 nullifier);

    // =========================================================================
    //  FUNCTIONS
    // =========================================================================

    /// @notice Mark a nullifier as used. Reverts if already used.
    /// @dev    CALLER: must hold VERIFIER_ROLE.
    ///         Called by CredentialVerifier after successful Groth16 verification
    ///         and before emitting ProofVerified.
    /// @param nullifier The nullifier public signal from the ZK proof.
    function markUsed(uint256 nullifier) external;

    /// @notice Check whether a nullifier has been used.
    /// @param nullifier The nullifier to query.
    /// @return True if the nullifier was previously submitted; false otherwise.
    function isUsed(uint256 nullifier) external view returns (bool);

    /// @notice Return the block timestamp when the nullifier was first used.
    ///         Returns 0 if the nullifier has never been used.
    /// @param nullifier The nullifier to query.
    function usedAt(uint256 nullifier) external view returns (uint256);
}
