const hre = require("hardhat");

async function main() {
  const { ethers } = hre;
  const [signer] = await ethers.getSigners();
  const address = signer.address;
  console.log("Checking credentials for:", address);

  const fs = require('fs');
  const path = require('path');
  const configStr = fs.readFileSync(path.join(__dirname, '../frontend/src/config/deployedAddresses.ts'), 'utf8');
  const match = configStr.match(/credentialManager:\s*['"](0x[a-fA-F0-9]{40})['"]/);
  const CredentialManagerAddr = match[1];

  const CM = await ethers.getContractAt("CredentialManager", CredentialManagerAddr);

  try {
    const ids = await CM.getCredentialsBySubject(address, 0, 50);
    console.log("Credential IDs:", ids);

    for (const id of ids) {
      console.log(`Fetching credential ${id}...`);
      const cred = await CM.getCredential(id);
      console.log("Credential details:", cred);
    }
  } catch (error) {
    console.error("Error fetching credentials:", error);
  }
}

main().catch(console.error);
