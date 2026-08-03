const ethers = require('ethers');
const fs = require('fs');
const path = require('path');

async function main() {
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  const signer = await provider.getSigner(0);
  
  const configStr = fs.readFileSync(path.join(__dirname, '../frontend/src/config/deployedAddresses.ts'), 'utf8');
  const cmMatch = configStr.match(/credentialManager:\s*['"](0x[a-fA-F0-9]{40})['"]/);
  const idMatch = configStr.match(/identityRegistry:\s*['"](0x[a-fA-F0-9]{40})['"]/);
  const didMatch = configStr.match(/didRegistry:\s*['"](0x[a-fA-F0-9]{40})['"]/);
  
  const idReg = new ethers.Contract(idMatch[1], ["function isActive(address) external view returns (bool)"], provider);
  const didReg = new ethers.Contract(didMatch[1], [
      "function resolveDID(address) external view returns (tuple(address controller, bool deactivated, uint64 createdAt, uint64 updatedAt, bytes32 docHash))",
      "function isDIDActive(address) external view returns (bool)"
  ], provider);
  
  const addr = signer.address;
  console.log("Checking:", addr);
  
  try {
      const isIdActive = await idReg.isActive(addr);
      console.log("Identity Active:", isIdActive);
  } catch(e) {
      console.log("Error checking Identity:", e.message);
  }

  try {
      const isDidActive = await didReg.isDIDActive(addr);
      console.log("DID Active (via isDIDActive):", isDidActive);
  } catch(e) {
      console.log("Error checking DID active:", e.message);
  }

  try {
      const doc = await didReg.resolveDID(addr);
      console.log("DID Document Controller:", doc.controller);
  } catch (e) {
      console.log("DID Document error:", e.message);
  }
}

main().catch(console.error);
