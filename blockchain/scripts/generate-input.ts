import { buildPoseidon, buildEddsa } from "circomlibjs";
import { ethers } from "ethers";
import * as fs from "fs";

async function main() {
  const poseidon = await buildPoseidon();
  const eddsa = await buildEddsa();
  const F = poseidon.F;

  // 1. Generate Issuer Keys (Election Commission)
  // We use a deterministic dummy private key for testing
  const issuerPrvKey = Buffer.from("0000000000000000000000000000000000000000000000000000000000000001", "hex");
  const issuerPubKey = eddsa.prv2pub(issuerPrvKey);

  // 2. Compute Issuer Key Hash: Poseidon(pubKeyX, pubKeyY)
  const issuerKeyHash = poseidon([issuerPubKey[0], issuerPubKey[1]]);

  // 3. Setup Mock Data
  const SNARK_SCALAR_FIELD = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
  const mockCid = "QmCredential123456789";
  const credentialHash = BigInt(ethers.keccak256(ethers.toUtf8Bytes(mockCid))) % SNARK_SCALAR_FIELD;
  
  const schemaHash = 987654321n;     
  
  // Alice's Private Data
  const birthTimestamp = 946684800n; // Jan 1, 2000
  const holderSecret = 111222333n;

  // System Parameters
  const currentTimestamp = 1735689600n; // Jan 1, 2025 (Alice is 25)
  // ~18 years in seconds (ignoring leap years for simplicity in this demo)
  const minimumAge = 18n * 365n * 24n * 60n * 60n; 

  // 4. Create the signed message: Poseidon(credentialHash, birthTimestamp, schemaHash)
  const messageHash = poseidon([credentialHash, birthTimestamp, schemaHash]);

  // 5. Issuer signs the message using EdDSA
  const signature = eddsa.signPoseidon(issuerPrvKey, messageHash);

  // 6. Compute Replay Nullifier: Poseidon(holderSecret, credentialHash)
  const nullifier = poseidon([holderSecret, credentialHash]);

  // 7. Format Output for Circom (JSON requires strings for large numbers)
  const input = {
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

  fs.writeFileSync("input.json", JSON.stringify(input, null, 2));
  console.log("Successfully generated input.json with valid constraints!");
}

main().catch(console.error);
