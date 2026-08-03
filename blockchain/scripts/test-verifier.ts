import { network } from "hardhat";
import * as fs from "fs";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses";

// Helper to format SnarkJS proof for Solidity
function exportCallDataGroth16(proof: any, _publicSignals: any) {
  return {
    pA: [proof.pi_a[0], proof.pi_a[1]],
    pB: [
      [proof.pi_b[0][1], proof.pi_b[0][0]],
      [proof.pi_b[1][1], proof.pi_b[1][0]],
    ],
    pC: [proof.pi_c[0], proof.pi_c[1]],
    publicSignals: _publicSignals,
  };
}

async function main() {
  const hre = await import("hardhat");
  const { ethers } = hre;
  
  const verifier = await ethers.getContractAt("Groth16Verifier", DEPLOYED_ADDRESSES.groth16Verifier);
  
  const proofPath = "proof.json";
  const pubPath = "public.json";
  const proofJson = JSON.parse(fs.readFileSync(proofPath, "utf8"));
  const publicJson = JSON.parse(fs.readFileSync(pubPath, "utf8"));

  const formattedProof = exportCallDataGroth16(proofJson, publicJson);
  
  console.log("Calling verifier.verifyProof directly...");
  const isValid = await verifier.verifyProof(
      formattedProof.pA,
      formattedProof.pB,
      formattedProof.pC,
      formattedProof.publicSignals
  );
  
  console.log("Direct Verifier Result:", isValid);
}

main().catch(console.error);
