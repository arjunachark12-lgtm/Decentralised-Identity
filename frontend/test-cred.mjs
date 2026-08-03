import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';

// Assuming we run from frontend dir
const rpcUrl = "http://127.0.0.1:8545";
const provider = new ethers.JsonRpcProvider(rpcUrl);

const address = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

const deployedPath = path.join(process.cwd(), 'src/config/deployedAddresses.ts');
const configStr = fs.readFileSync(deployedPath, 'utf8');
const match = configStr.match(/credentialManager:\s*['"](0x[a-fA-F0-9]{40})['"]/);
const CredentialManagerAddr = match[1];

const abiPath = path.join(process.cwd(), 'src/config/abis/CredentialManager.json');
const abiJson = JSON.parse(fs.readFileSync(abiPath, 'utf8'));

const CM = new ethers.Contract(CredentialManagerAddr, abiJson.abi, provider);

async function main() {
  console.log("Checking credentials for:", address);
  try {
    const ids = await CM.getCredentialsBySubject(address, 0, 50);
    console.log("Credential IDs:", ids);

    for (const id of ids) {
      console.log(`Fetching credential ${id}...`);
      const cred = await CM.getCredential(id);
      console.log("Credential details:", cred);
      console.log("schemaHash:", cred.schemaHash);
    }
  } catch (error) {
    console.error("Error fetching credentials:", error);
  }
}

main().catch(console.error);
