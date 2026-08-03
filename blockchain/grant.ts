import hre from "hardhat";

async function main() {
  const { ethers } = hre;
  const [signer] = await ethers.getSigners();
  
  const fs = require('fs');
  const path = require('path');
  const configStr = fs.readFileSync(path.join(__dirname, '../frontend/src/config/deployedAddresses.ts'), 'utf8');
  const match = configStr.match(/credentialManager:\s*['"](0x[a-fA-F0-9]{40})['"]/);
  const CredentialManagerAddr = match[1];

  console.log("CredentialManager:", CredentialManagerAddr);
  
  const ISSUER_ROLE = ethers.id("ISSUER_ROLE");
  
  const abi = ["function grantRole(bytes32 role, address account) external"];
  const cm = new ethers.Contract(CredentialManagerAddr, abi, signer);
  
  console.log("Granting ISSUER_ROLE to:", signer.address);
  const tx = await cm.grantRole(ISSUER_ROLE, signer.address);
  await tx.wait();
  console.log("Role granted!");
}

main().catch(console.error);
