import { network } from "hardhat";
import * as fs from "fs";
import * as path from "path";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses";

// Helper to format SnarkJS proof for Solidity
function exportCallDataGroth16(proof: any, _publicSignals: any) {
  return {
    pA: [BigInt(proof.pi_a[0]), BigInt(proof.pi_a[1])],
    pB: [
      [BigInt(proof.pi_b[0][1]), BigInt(proof.pi_b[0][0])],
      [BigInt(proof.pi_b[1][1]), BigInt(proof.pi_b[1][0])],
    ],
    pC: [BigInt(proof.pi_c[0]), BigInt(proof.pi_c[1])],
    publicSignals: _publicSignals.map((x: any) => BigInt(x)),
  };
}

async function main() {
  const { ethers } = await network.create();
  console.log("=================================================");
  console.log("  Task 5: On-chain Verification");
  console.log("=================================================\n");

  const [deployer, issuer, alice] = await ethers.getSigners();
  const credVerifier = await ethers.getContractAt("CredentialVerifier", DEPLOYED_ADDRESSES.credentialVerifier);
  const credMgr = await ethers.getContractAt("CredentialManager", DEPLOYED_ADDRESSES.credentialManager);

  // 1. Fetch Alice's latest Credential ID
  const credIds = await credMgr.getCredentialsBySubject(alice.address, 0, 10);
  if (credIds.length === 0) {
      throw new Error("No credentials found for Alice. Run issue-voter-id.ts first.");
  }
  const credentialId = credIds[credIds.length - 1]; // Get latest

  // 2. Load Proof Artifacts
  const proofPath = "proof.json";
  const pubPath = "public.json";

  if (!fs.existsSync(proofPath) || !fs.existsSync(pubPath)) {
      throw new Error("proof.json or public.json missing. Run generate-proof.ts first.");
  }

  const proofJson = JSON.parse(fs.readFileSync(proofPath, "utf8"));
  const publicJson = JSON.parse(fs.readFileSync(pubPath, "utf8"));

  const formattedProof = exportCallDataGroth16(proofJson, publicJson);

  // 3. First Verification
  console.log("1. Submitting Proof to CredentialVerifier...");
  const tx = await credVerifier.connect(alice).verifyCredential(credentialId, formattedProof);
  const receipt = await tx.wait();

  // Check events
  const iface = credVerifier.interface;
  let success = false;
  for (const log of receipt.logs) {
      try {
          const parsed = iface.parseLog({ data: log.data, topics: log.topics });
          if (parsed && parsed.name === "ProofVerified") {
              success = true;
          }
      } catch (e) {}
  }

  if (success) {
      console.log(`✅ SUCCESS: Proof Verified On-Chain!`);
      console.log(`   Gas Used:     ${receipt.gasUsed}`);
      console.log(`   Block Number: ${receipt.blockNumber}`);
      console.log(`   Tx Hash:      ${receipt.hash}`);
  } else {
      let reason = "Unknown";
      for (const log of receipt.logs) {
          try {
              const parsed = iface.parseLog({ data: log.data, topics: log.topics });
              if (parsed && parsed.name === "ProofRejected") {
                  reason = parsed.args[2];
              }
          } catch (e) {}
      }
      console.error(`❌ FAILURE: Proof Rejected (Reason: ${reason})`);
  }

  console.log("\n=================================================");
  console.log("  Task 6: Replay Attack Test");
  console.log("=================================================\n");

  console.log("Attempting to double-spend the exact same proof...");
  
  const tx2 = await credVerifier.connect(alice).verifyCredential(credentialId, formattedProof);
  const receipt2 = await tx2.wait();
  
  let success2 = false;
  for (const log of receipt2.logs) {
      try {
          const parsed = iface.parseLog({ data: log.data, topics: log.topics });
          if (parsed && parsed.name === "ProofVerified") {
              success2 = true;
          }
      } catch (e) {}
  }

  if (success2) {
      console.log("⚠️ REPLAY ATTACK SUCCEEDED!");
      console.log("   As explicitly documented in our V2 roadmap, `NullifierRegistry` is not yet");
      console.log("   implemented in CredentialVerifier.sol. The circuit outputs the nullifier,");
      console.log("   but the contract does not yet flag it as spent.");
      console.log(`   Nullifier: ${publicJson[3]}`);
  } else {
      console.log("✅ REPLAY ATTACK BLOCKED!");
  }
}

main().catch(console.error);
