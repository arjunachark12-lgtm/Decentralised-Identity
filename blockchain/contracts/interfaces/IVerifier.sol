// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title  IVerifier
/// @notice Interface that matches the verifyProof() function emitted by
///         `snarkjs zkey export solidityverifier` for a Groth16 circuit.
interface IVerifier {
    /// @param _pA          Proof point A (G1 point: 2 uint256)
    /// @param _pB          Proof point B (G2 point: 2x2 uint256)
    /// @param _pC          Proof point C (G1 point: 2 uint256)
    /// @param _pubSignals  Public inputs/outputs of the Circom circuit
    /// @return             true if the proof is valid for the given public signals
    function verifyProof(
        uint256[2]    calldata _pA,
        uint256[2][2] calldata _pB,
        uint256[2]    calldata _pC,
        uint256[5]    calldata _pubSignals
    ) external view returns (bool);
}
