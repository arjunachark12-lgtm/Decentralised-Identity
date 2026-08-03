pragma circom 2.0.0;

include "../node_modules/circomlib/circuits/poseidon.circom";
include "../node_modules/circomlib/circuits/eddsaposeidon.circom";
include "../node_modules/circomlib/circuits/comparators.circom";

/// @title VoterID
/// @notice Cryptographically proves possession of a valid Voter ID,
///         binding the proof to an on-chain credentialHash, verifying the 
///         issuer's signature, checking voting age, computing a nullifier,
///         and binding the issuer's public key securely.
template VoterID() {
    // ------------------------------------------------------------------------
    // Public Inputs (Order determines the final publicSignals array index)
    // ------------------------------------------------------------------------
    signal input credentialHash;   // publicSignals[0]
    signal input currentTimestamp; // publicSignals[1]
    signal input minimumAge;       // publicSignals[2]
    signal input nullifier;        // publicSignals[3]
    signal input issuerKeyHash;    // publicSignals[4]
    
    // ------------------------------------------------------------------------
    // Private Inputs
    // ------------------------------------------------------------------------
    signal input birthTimestamp;
    signal input schemaHash;
    signal input holderSecret;
    
    // BabyJubJub curve point (x, y) for the issuer's public key
    signal input issuerPublicKey[2];

    // EdDSA signature from the issuer (R8x, R8y, S)
    signal input issuerSignature[3];

    // ------------------------------------------------------------------------
    // Constraints
    // ------------------------------------------------------------------------

    // 1. Construct the message hash (excluding holderSecret)
    //    message = Poseidon(credentialHash, birthTimestamp, schemaHash)
    component messageHasher = Poseidon(3);
    messageHasher.inputs[0] <== credentialHash;
    messageHasher.inputs[1] <== birthTimestamp;
    messageHasher.inputs[2] <== schemaHash;

    // 2. Verify Issuer Signature (EdDSA with Poseidon hash)
    component sigVerifier = EdDSAPoseidonVerifier();
    sigVerifier.enabled <== 1;
    sigVerifier.Ax <== issuerPublicKey[0];
    sigVerifier.Ay <== issuerPublicKey[1];
    sigVerifier.R8x <== issuerSignature[0];
    sigVerifier.R8y <== issuerSignature[1];
    sigVerifier.S <== issuerSignature[2];
    sigVerifier.M <== messageHasher.out;

    // 3. Bind Issuer Public Key Hash
    //    issuerKeyHash = Poseidon(issuerPublicKeyX, issuerPublicKeyY)
    component keyHasher = Poseidon(2);
    keyHasher.inputs[0] <== issuerPublicKey[0];
    keyHasher.inputs[1] <== issuerPublicKey[1];
    issuerKeyHash === keyHasher.out;

    // 4. Verify Nullifier Computation: Poseidon(holderSecret, credentialHash)
    //    This binds the nullifier to the specific holder AND the specific credential,
    //    preventing replay attacks.
    component nullifierHasher = Poseidon(2);
    nullifierHasher.inputs[0] <== holderSecret;
    nullifierHasher.inputs[1] <== credentialHash;
    nullifier === nullifierHasher.out;

    // 5. Verify Age: (currentTimestamp - birthTimestamp) >= minimumAge
    //    We check that birthTimestamp + minimumAge <= currentTimestamp.
    //    (Using 64-bit comparison, which is safe for UNIX timestamps)
    component ageCheck = GreaterEqThan(64);
    ageCheck.in[0] <== currentTimestamp;
    ageCheck.in[1] <== birthTimestamp + minimumAge;
    ageCheck.out === 1;
}

// ----------------------------------------------------------------------------
// Main Component
// ----------------------------------------------------------------------------
// We declare the public inputs explicitly. This guarantees the off-chain proof
// matches the expected indices in the Solidity verifier.
component main { public [ credentialHash, currentTimestamp, minimumAge, nullifier, issuerKeyHash ] } = VoterID();
