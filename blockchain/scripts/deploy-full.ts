import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.create();
  console.log("=================================================");
  console.log("  Task 1 & 2: Deploy & Bootstrap Infrastructure");
  console.log("=================================================\n");

  const [deployer, issuer] = await ethers.getSigners();
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Issuer (Election Commission): ${issuer.address}\n`);

  // 1. Deploy IdentityRegistry
  const IdentityRegistry = await ethers.getContractFactory("IdentityRegistry");
  const identityReg = await IdentityRegistry.deploy(deployer.address);
  await identityReg.waitForDeployment();
  const idRegAddr = await identityReg.getAddress();
  console.log(`✅ IdentityRegistry deployed at: ${idRegAddr}`);

  // 2. Deploy DIDRegistry
  const DIDRegistry = await ethers.getContractFactory("DIDRegistry");
  const didReg = await DIDRegistry.deploy(idRegAddr, deployer.address);
  await didReg.waitForDeployment();
  const didRegAddr = await didReg.getAddress();
  console.log(`✅ DIDRegistry deployed at: ${didRegAddr}`);

  // 3. Deploy CredentialManager
  const CredentialManager = await ethers.getContractFactory("CredentialManager");
  const credMgr = await CredentialManager.deploy(idRegAddr, didRegAddr, deployer.address);
  await credMgr.waitForDeployment();
  const credMgrAddr = await credMgr.getAddress();
  console.log(`✅ CredentialManager deployed at: ${credMgrAddr}`);

  // 4. Deploy SchemaRegistry
  const SchemaRegistry = await ethers.getContractFactory("SchemaRegistry");
  const schemaReg = await SchemaRegistry.deploy(deployer.address);
  await schemaReg.waitForDeployment();
  const schemaRegAddr = await schemaReg.getAddress();
  console.log(`✅ SchemaRegistry deployed at: ${schemaRegAddr}`);

  // 5. Deploy TrustedIssuerRegistry
  const TrustedIssuerRegistry = await ethers.getContractFactory("TrustedIssuerRegistry");
  const issuerReg = await TrustedIssuerRegistry.deploy(schemaRegAddr, deployer.address);
  await issuerReg.waitForDeployment();
  const issuerRegAddr = await issuerReg.getAddress();
  console.log(`✅ TrustedIssuerRegistry deployed at: ${issuerRegAddr}`);

  // 6. Deploy Verifier.sol (Groth16 Verifier)
  const Verifier = await ethers.getContractFactory("Groth16Verifier");
  const verifierGroth16 = await Verifier.deploy();
  await verifierGroth16.waitForDeployment();
  const verifierAddr = await verifierGroth16.getAddress();
  console.log(`✅ Groth16Verifier deployed at: ${verifierAddr}`);

  // 6b. Deploy NullifierRegistry (replay-protection store for ZK nullifiers)
  const NullifierRegistry = await ethers.getContractFactory("NullifierRegistry");
  const nullifierReg = await NullifierRegistry.deploy(deployer.address);
  await nullifierReg.waitForDeployment();
  const nullifierRegAddr = await nullifierReg.getAddress();
  console.log(`✅ NullifierRegistry deployed at: ${nullifierRegAddr}`);

  // 7. Deploy CredentialVerifier
  //    Constructor (v1.1): credentialManager, trustedIssuerRegistry, nullifierRegistry, initialAdmin
  const CredentialVerifier = await ethers.getContractFactory("CredentialVerifier");
  const credVerifier = await CredentialVerifier.deploy(
    credMgrAddr,
    issuerRegAddr,
    nullifierRegAddr,   // ← NullifierRegistry (ADR-002)
    deployer.address    // ← initialAdmin
  );
  await credVerifier.waitForDeployment();
  const credVerifierAddr = await credVerifier.getAddress();
  console.log(`✅ CredentialVerifier deployed at: ${credVerifierAddr}`);

  // 8. Connect Groth16 Verifier to CredentialVerifier
  await (await credVerifier.setVerifier(verifierAddr)).wait();
  console.log(`   -> Linked Groth16Verifier to CredentialVerifier`);

  // 9. Grant VERIFIER_ROLE on NullifierRegistry to CredentialVerifier (ADR-002)
  //    Without this grant, verifyCredential() reverts when it calls markUsed().
  const VERIFIER_ROLE = await nullifierReg.VERIFIER_ROLE();
  await (await nullifierReg.grantRole(VERIFIER_ROLE, credVerifierAddr)).wait();
  console.log(`   -> Granted VERIFIER_ROLE to CredentialVerifier`);

  console.log("\n=================================================");
  console.log("  Bootstrapping Data...");
  console.log("=================================================");

  // Bootstrap Schema
  const VOTER_ID_HASH = ethers.keccak256(ethers.toUtf8Bytes("VoterIDCard"));
  await (await schemaReg.addSchema(VOTER_ID_HASH, "VoterIDCard")).wait();
  console.log(`   -> Registered Schema: VoterIDCard (${VOTER_ID_HASH})`);

  // Bootstrap Issuer
  // Using the dummy issuerKeyHash we used in testing (from generate-input.ts)
  // issuerPubKey = [ ..., ... ] -> Poseidon hash = 11116279145657805166299168925562725459341499599540051608674996963499426986568n
  // Let's actually pull it from input.json if it exists, otherwise fallback to 0
  let issuerKeyHashStr = "0";
  try {
      const inputJson = JSON.parse(fs.readFileSync("input.json", "utf8"));
      issuerKeyHashStr = inputJson.issuerKeyHash;
  } catch(e) {
      console.warn("Could not read input.json, using fallback 123 for issuerKeyHash");
      issuerKeyHashStr = "123";
  }
  const issuerKeyHash = BigInt(issuerKeyHashStr);

  await (await issuerReg.addIssuer(issuer.address, "Election Commission", issuerKeyHash, [VOTER_ID_HASH])).wait();
  console.log(`   -> Registered Issuer: Election Commission (KeyHash: ${issuerKeyHashStr})`);

  // Verify Issuer is Trusted
  const isTrusted = await issuerReg.isIssuerTrustedForSchema(issuer.address, VOTER_ID_HASH);
  console.log(`   -> isIssuerTrustedForSchema: ${isTrusted}`);

  // Grant ISSUER_ROLE in CredentialManager
  const ISSUER_ROLE = await credMgr.ISSUER_ROLE();
  await (await credMgr.grantRole(ISSUER_ROLE, issuer.address)).wait();
  console.log(`   -> Granted ISSUER_ROLE to Election Commission`);
  
  // Register Issuer Identity
  await (await identityReg.connect(issuer).registerIdentity("QmIssuerId")).wait();
  await (await didReg.connect(issuer).createDID("QmIssuerDID")).wait();
  console.log(`   -> Registered Issuer Identity & DID`);

  // Save Addresses
  const config = `export const DEPLOYED_ADDRESSES = {
  identityRegistry: "${idRegAddr}",
  didRegistry: "${didRegAddr}",
  credentialManager: "${credMgrAddr}",
  schemaRegistry: "${schemaRegAddr}",
  trustedIssuerRegistry: "${issuerRegAddr}",
  groth16Verifier: "${verifierAddr}",
  nullifierRegistry: "${nullifierRegAddr}",
  credentialVerifier: "${credVerifierAddr}"
};
`;
  fs.writeFileSync("../frontend/src/config/deployedAddresses.ts", config);
  console.log("\\n✅ Saved deployed addresses to ../frontend/src/config/deployedAddresses.ts");
}

main().catch(console.error);
