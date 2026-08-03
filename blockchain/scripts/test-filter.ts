import { network } from "hardhat";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses.js";

async function main() {
  const { ethers } = await network.create();
  
  const cv = await ethers.getContractAt("CredentialVerifier", DEPLOYED_ADDRESSES.credentialVerifier);
  
  const allVerified = await cv.queryFilter(cv.filters.ProofVerified(), 0, "latest");
  console.log("Verified logs:", allVerified.length);
  for (const log of allVerified) {
      console.log("Verifier:", log.args.verifier);
  }
  
  const allRejected = await cv.queryFilter(cv.filters.ProofRejected(), 0, "latest");
  console.log("Rejected logs:", allRejected.length);
  for (const log of allRejected) {
      console.log("Reason:", log.args.reason);
  }
}
main().catch(console.error);
