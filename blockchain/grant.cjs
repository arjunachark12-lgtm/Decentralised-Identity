const ethers = require('ethers');
const fs = require('fs');
const path = require('path');

async function main() {
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  const signer = await provider.getSigner(0); // deployer Account 0
  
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
