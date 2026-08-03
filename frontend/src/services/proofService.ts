// @ts-ignore
import * as snarkjs from 'snarkjs';
// @ts-ignore
import { buildPoseidon, buildEddsa } from 'circomlibjs';

export class ProofService {
  /**
   * Generates a Groth16 proof in the browser.
   * @param partialInput The JSON object containing the partial inputs from the UI.
   */
  async generateProof(partialInput: any) {
    try {
      const poseidon = await buildPoseidon();
      const eddsa = await buildEddsa();
      const F = poseidon.F;

      // 1. Generate Dummy Issuer Keys (Same as hardhat setup)
      const issuerPrvKey = new Uint8Array(32);
      issuerPrvKey[31] = 1; // "0...01"
      const issuerPubKey = eddsa.prv2pub(issuerPrvKey);

      // 2. Compute Issuer Key Hash
      const issuerKeyHash = poseidon([issuerPubKey[0], issuerPubKey[1]]);

      // 3. Extract parameters
      let credentialHash;
      let schemaHash;
      let birthTimestamp;
      let holderSecret;

      try {
        credentialHash = BigInt(partialInput.credentialHash);
      } catch(e) { throw new Error(`credentialHash error: Cannot convert ${partialInput.credentialHash} to BigInt`); }
      
      try {
        schemaHash = BigInt(partialInput.schemaHash);
      } catch(e) { throw new Error(`schemaHash error: Cannot convert ${partialInput.schemaHash} to BigInt`); }
      
      try {
        birthTimestamp = BigInt(partialInput.birthTimestamp);
      } catch(e) { throw new Error(`birthTimestamp error: Cannot convert ${partialInput.birthTimestamp} to BigInt`); }
      
      try {
        holderSecret = BigInt(partialInput.holderSecret);
      } catch (e) {
        // If the user typed a string, hash it to a 31-byte BigInt 
        try {
          const { ethers } = await import('ethers');
          const hashHex = ethers.id(partialInput.holderSecret).substring(0, 64);
          holderSecret = BigInt(hashHex);
        } catch(err) {
          throw new Error(`holderSecret hashing error: ${err.message}`);
        }
      }

      const currentTimestamp = BigInt(Math.floor(Date.now() / 1000));
      // ~18 years in seconds (ignoring leap years for simplicity)
      const minimumAge = BigInt(18 * 365 * 24 * 60 * 60);

      // 4. Create the signed message: Poseidon(credentialHash, birthTimestamp, schemaHash)
      const messageHash = poseidon([credentialHash, birthTimestamp, schemaHash]);

      // 5. Issuer signs the message
      const signature = eddsa.signPoseidon(issuerPrvKey, messageHash);

      // 6. Compute Nullifier
      const nullifier = poseidon([holderSecret, credentialHash]);

      // 7. Format full input
      const fullInput = {
        credentialHash: credentialHash.toString(),
        currentTimestamp: currentTimestamp.toString(),
        minimumAge: minimumAge.toString(),
        nullifier: F.toObject(nullifier).toString(),
        issuerKeyHash: F.toObject(issuerKeyHash).toString(),
        birthTimestamp: birthTimestamp.toString(),
        schemaHash: schemaHash.toString(),
        holderSecret: holderSecret.toString(),
        issuerPublicKey: [
          F.toObject(issuerPubKey[0]).toString(),
          F.toObject(issuerPubKey[1]).toString()
        ],
        issuerSignature: [
          F.toObject(signature.R8[0]).toString(),
          F.toObject(signature.R8[1]).toString(),
          signature.S.toString()
        ]
      };

      const { proof, publicSignals } = await snarkjs.groth16.fullProve(
        fullInput,
        "/zk/voter_id.wasm",
        "/zk/voter_id_final.zkey"
      );
      return { proof, publicSignals };
    } catch (error) {
      console.error("Error generating proof:", error);
      throw error;
    }
  }

  /**
   * Formats the proof output from snarkjs into the format expected by the Solidity Verifier
   */
  exportCallData(proof: any, publicSignals: any) {
    return {
      pA: [BigInt(proof.pi_a[0]), BigInt(proof.pi_a[1])],
      pB: [
        [BigInt(proof.pi_b[0][1]), BigInt(proof.pi_b[0][0])],
        [BigInt(proof.pi_b[1][1]), BigInt(proof.pi_b[1][0])],
      ],
      pC: [BigInt(proof.pi_c[0]), BigInt(proof.pi_c[1])],
      publicSignals: publicSignals.map((x: any) => BigInt(x)),
    };
  }
}
