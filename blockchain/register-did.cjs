const ethers = require('ethers');
const fs = require('fs');
const path = require('path');

async function main() {
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  const signer = await provider.getSigner(0);
  
  const configStr = fs.readFileSync(path.join(__dirname, '../frontend/src/config/deployedAddresses.ts'), 'utf8');
  const didMatch = configStr.match(/didRegistry:\s*['"](0x[a-fA-F0-9]{40})['"]/);
  const didReg = new ethers.Contract(didMatch[1], [
      "function createDID(string calldata didDocCid) external",
      "function isDIDActive(address) external view returns (bool)"
  ], signer);
  
  const addr = signer.address;
  console.log("Checking DID for:", addr);
  
  const isActive = await didReg.isDIDActive(addr);
  if (!isActive) {
      console.log("DID not active. Creating DID...");
      const tx = await didReg.createDID("QmTestDidDoc123");
      await tx.wait();
      console.log("DID Created!");
  } else {
      console.log("DID is already active!");
  }
}

main().catch(console.error);
