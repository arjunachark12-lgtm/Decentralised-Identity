import { network } from "hardhat";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses.js";

async function main() {
  const { ethers } = await network.create();
  const [admin] = await ethers.getSigners();
  
  const cm = await ethers.getContractAt("CredentialManager", DEPLOYED_ADDRESSES.credentialManager);
  
  // Find admin's credential
  const result = await cm.getCredentialsBySubject(admin.address, 0, 10);
  console.log("Found credentials:", result.totalCount);
  if (result.totalCount === 0n) {
    console.log("No credentials found for admin!");
    return;
  }
  
  const credId = result.credentialIds[0];
  console.log("Credential ID:", credId);
  
  const cv = await ethers.getContractAt("CredentialVerifier", DEPLOYED_ADDRESSES.credentialVerifier);
  
  const dummyProof = {
      pA: [0, 0],
      pB: [[0, 0], [0, 0]],
      pC: [0, 0],
      publicSignals: [0, 0, 0, 0, 0]
  };
  
  console.log("Calling staticCall on verifyCredential...");
  try {
      const callResult = await cv.verifyCredential.staticCall(credId, dummyProof);
      console.log("Static call returned:", callResult);
      
      console.log("Now calling actual transaction...");
      const tx = await cv.verifyCredential(credId, dummyProof);
      console.log("Tx hash:", tx.hash);
      const receipt = await tx.wait();
      console.log("Receipt status:", receipt.status);
  } catch (err: any) {
      console.log("Reverted:", err.message);
      if (err.data) console.log("Data:", err.data);
  }
}
main().catch(console.error);
