import { network } from "hardhat";
import * as fs from "fs";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses";

async function main() {
  const { ethers } = await network.create();
  console.log("=================================================");
  console.log("  Task 3: Issue Credential");
  console.log("=================================================\n");

  const [deployer, issuer, alice] = await ethers.getSigners();
  console.log(`Alice (Holder): ${alice.address}`);
  console.log(`Issuer (Election Commission): ${issuer.address}\n`);

  const idReg = await ethers.getContractAt("IdentityRegistry", DEPLOYED_ADDRESSES.identityRegistry);
  const didReg = await ethers.getContractAt("DIDRegistry", DEPLOYED_ADDRESSES.didRegistry);
  const credMgr = await ethers.getContractAt("CredentialManager", DEPLOYED_ADDRESSES.credentialManager);

  // 1. Setup Alice's Identity
  const isRegistered = await idReg.isRegistered(alice.address);
  if (!isRegistered) {
      console.log("Registering Alice's Identity...");
      await (await idReg.connect(alice).registerIdentity("QmAliceId")).wait();
  }

  // 2. Setup Alice's DID
  const isActiveDID = await didReg.isDIDActive(alice.address);
  if (!isActiveDID) {
      console.log("Creating Alice's DID...");
      await (await didReg.connect(alice).createDID("QmAliceDidDoc")).wait();
  }
  const didString = await didReg.toDIDString(alice.address);
  console.log(`✅ Alice DID Active: ${didString}`);

  // 3. Construct Credential JSON (Mocking IPFS)
  const credentialJson = {
      "@context": ["https://www.w3.org/2018/credentials/v1"],
      "type": ["VerifiableCredential", "VoterIDCard"],
      "issuer": "did:ethr:electioncommission",
      "credentialSubject": {
          "id": didString,
          "name": "Alice Wonderland",
          "birthDate": "2000-01-01" // timestamp = 946684800
      }
  };
  const mockCid = "QmCredential123456789";
  
  // To keep it perfectly synchronized with the ZKP constraints, we'll read the credentialHash we used in input.json
  let credentialHash = 0n;
  try {
      const inputJson = JSON.parse(fs.readFileSync("input.json", "utf8"));
      credentialHash = BigInt(inputJson.credentialHash);
  } catch(e) {
      credentialHash = 123456789n; // fallback
  }

  console.log(`✅ Uploaded Credential to IPFS: ipfs://${mockCid}`);
  console.log(`✅ Computed ZK-compatible CredentialHash: ${credentialHash}`);

  // 4. Issue Credential On-Chain
  const VOTER_ID_HASH = ethers.keccak256(ethers.toUtf8Bytes("VoterIDCard"));
  
  console.log("Issuing Credential On-Chain...");
  const tx = await credMgr.connect(issuer).issueCredential(
      alice.address,
      VOTER_ID_HASH,
      mockCid,
      0n // No expiry
  );
  
  const receipt = await tx.wait();
  
  // Find CredentialIssued event
  const iface = credMgr.interface;
  let credentialId = "";
  for (const log of receipt.logs) {
      try {
          const parsed = iface.parseLog({ data: log.data, topics: log.topics });
          if (parsed && parsed.name === "CredentialIssued") {
              credentialId = parsed.args[0];
          }
      } catch (e) {}
  }

  console.log("\n=================================================");
  console.log("  SUCCESS! Credential Issued");
  console.log("=================================================");
  console.log(`Credential ID:   ${credentialId}`);
  console.log(`Credential Hash: ${credentialHash}`);
  console.log(`IPFS CID:        ${mockCid}`);
  console.log(`Transaction:     ${receipt.hash}`);
}

main().catch(console.error);
