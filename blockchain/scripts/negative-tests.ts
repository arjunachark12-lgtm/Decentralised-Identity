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
  console.log("  Task 7: Negative Test Suite");
  console.log("=================================================\n");

  const [deployer, issuer, alice] = await ethers.getSigners();
  const credVerifier = await ethers.getContractAt("CredentialVerifier", DEPLOYED_ADDRESSES.credentialVerifier);
  const credMgr = await ethers.getContractAt("CredentialManager", DEPLOYED_ADDRESSES.credentialManager);

  // Fetch Alice's latest Credential ID
  const credIds = await credMgr.getCredentialsBySubject(alice.address, 0, 10);
  const credentialId = credIds[credIds.length - 1]; 

  const proofPath = "proof.json";
  const pubPath = "public.json";
  const proofJson = JSON.parse(fs.readFileSync(proofPath, "utf8"));
  const publicJson = JSON.parse(fs.readFileSync(pubPath, "utf8"));

  let testCount = 0;
  let passedCount = 0;

  async function runTest(name: string, modifyProof: any, expectedEventData: string) {
      testCount++;
      const formattedProof = exportCallDataGroth16(modifyProof.proof, modifyProof.publicSignals);
      
      const tx = await credVerifier.connect(alice).verifyCredential(credentialId, formattedProof);
      const receipt = await tx.wait();

      const iface = credVerifier.interface;
      let actualRejection = "";
      for (const log of receipt.logs) {
          try {
              const parsed = iface.parseLog({ data: log.data, topics: log.topics });
              if (parsed && parsed.name === "ProofRejected") {
                  actualRejection = parsed.args[2];
              }
          } catch (e) {}
      }

      const pass = actualRejection === expectedEventData;
      if (pass) passedCount++;

      console.log(`Test: ${name}`);
      console.log(`Expected: Reject (${expectedEventData})`);
      console.log(`Actual:   Reject (${actualRejection || "NONE"})`);
      console.log(`Status:   ${pass ? "✅ PASS" : "❌ FAIL"}\n`);
  }

  // Test 1: Wrong credentialHash
  const pubSignalsWrongHash = [...publicJson];
  pubSignalsWrongHash[0] = "999999999999";
  await runTest("Wrong credentialHash", { proof: proofJson, publicSignals: pubSignalsWrongHash }, "CredentialHashMismatch");

  // Test 2: Wrong issuerKeyHash
  const pubSignalsWrongIssuer = [...publicJson];
  pubSignalsWrongIssuer[4] = "888888888888";
  await runTest("Wrong issuerKeyHash", { proof: proofJson, publicSignals: pubSignalsWrongIssuer }, "InvalidIssuerKeyHash");

  // Test 3: Modified Proof (corrupted pA)
  const proofCorrupted = JSON.parse(JSON.stringify(proofJson));
  proofCorrupted.pi_a[0] = "123456789";
  await runTest("Modified proof (corrupted signature/crypto)", { proof: proofCorrupted, publicSignals: publicJson }, "InvalidProof");

  // Test 4: Revoked credential
  console.log("Revoking credential to test revocation status...");
  await (await credMgr.connect(issuer).revokeCredential(credentialId)).wait();
  
  await runTest("Revoked credential", { proof: proofJson, publicSignals: publicJson }, "CredentialNotActive");

  console.log("=================================================");
  console.log(`  Tests Passed: ${passedCount} / ${testCount}`);
  console.log("=================================================");
}

main().catch(console.error);
