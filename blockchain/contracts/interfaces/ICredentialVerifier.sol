// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title ICredentialVerifier
/// @notice Public interface for the ZK Credential Verifier layer.
interface ICredentialVerifier {
    
    // =========================================================================
    //  STRUCTS
    // =========================================================================

    /// @notice A zero-knowledge proof (Groth16) wrapped in a clean struct.
    struct Proof {
        uint256[2]    pA;
        uint256[2][2] pB;
        uint256[2]    pC;
        uint256[5]    publicSignals;
    }

    // =========================================================================
    //  EVENTS
    // =========================================================================

    event ProofVerified(bytes32 indexed credentialId, address indexed verifier, bytes32 credentialHash);
    event ProofRejected(bytes32 indexed credentialId, address indexed verifier, string reason);

    // =========================================================================
    //  CUSTOM ERRORS
    // =========================================================================

    error ZeroAddress();
    error InvalidPublicSignals();

    // =========================================================================
    //  FUNCTIONS
    // =========================================================================

    function setVerifier(address verifier) external;

    /// @notice Validates a credential and its zero-knowledge proof.
    /// @param credentialId The identifier of the credential in the CredentialManager.
    /// @param proof        The ZK Proof struct containing points and public signals.
    /// @return             True if the proof is perfectly bound to a valid, active credential.
    function verifyCredential(
        bytes32 credentialId,
        Proof calldata proof
    ) external returns (bool);
}
