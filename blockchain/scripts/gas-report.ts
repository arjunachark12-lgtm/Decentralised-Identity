import { ethers } from "hardhat";
import { buildPoseidon } from "circomlibjs";

async function main() {
    const [deployer, issuer, alice] = await ethers.getSigners();
    
    // 1. Deployment
    const IdentityRegistry = await ethers.getContractFactory("IdentityRegistry");
    const idTx = await IdentityRegistry.deploy(deployer.address);
    const idReceipt = await idTx.deploymentTransaction()?.wait();
    
    const DIDRegistry = await ethers.getContractFactory("DIDRegistry");
    const didTx = await DIDRegistry.deploy(deployer.address);
    const didReceipt = await didTx.deploymentTransaction()?.wait();

    const CredentialManager = await ethers.getContractFactory("CredentialManager");
    const credTx = await CredentialManager.deploy(await idTx.getAddress(), await didTx.getAddress(), deployer.address);
    const credReceipt = await credTx.deploymentTransaction()?.wait();

    const SchemaRegistry = await ethers.getContractFactory("SchemaRegistry");
    const schemaTx = await SchemaRegistry.deploy(deployer.address);
    const schemaReceipt = await schemaTx.deploymentTransaction()?.wait();

    const TrustedIssuerRegistry = await ethers.getContractFactory("TrustedIssuerRegistry");
    const issuerTx = await TrustedIssuerRegistry.deploy(await schemaTx.getAddress(), deployer.address);
    const issuerReceipt = await issuerTx.deploymentTransaction()?.wait();

    const Verifier = await ethers.getContractFactory("Groth16Verifier");
    const verifierTx = await Verifier.deploy();
    const verifierReceipt = await verifierTx.deploymentTransaction()?.wait();

    const CredentialVerifier = await ethers.getContractFactory("CredentialVerifier");
    const cvTx = await CredentialVerifier.deploy(await credTx.getAddress(), await issuerTx.getAddress(), deployer.address);
    const cvReceipt = await cvTx.deploymentTransaction()?.wait();
    
    await cvTx.setVerifier(await verifierTx.getAddress());

    const totalDeployGas = idReceipt!.gasUsed + didReceipt!.gasUsed + credReceipt!.gasUsed + schemaReceipt!.gasUsed + issuerReceipt!.gasUsed + verifierReceipt!.gasUsed + cvReceipt!.gasUsed;

    // Setup for issuance
    await idTx.connect(issuer).registerIdentity("QmIssuerId");
    await didTx.connect(issuer).createDID("QmIssuerDID");
    await credTx.grantRole(await credTx.ISSUER_ROLE(), issuer.address);
    await idTx.connect(alice).registerIdentity("QmAliceId");
    await didTx.connect(alice).createDID("QmAliceDID");

    // 2. Issuance
    const VOTER_ID_HASH = "0x7f6698e959f22cbb57b280e39e8daed9bc2b3400041828c49f79310cb60a4492";
    const issueTx = await credTx.connect(issuer).issueCredential(alice.address, VOTER_ID_HASH, "QmCredential123456789", 0);
    const issueReceipt = await issueTx.wait();

    // Setup for verification
    await schemaTx.addSchema(VOTER_ID_HASH, "VoterID", "url");
    const poseidon = await buildPoseidon();
    const issuerKeyHash = poseidon([1n, 2n]); // mock
    await issuerTx.registerIssuer(issuer.address, poseidon.F.toObject(issuerKeyHash));
    await issuerTx.setIssuerSchemaTrust(issuer.address, VOTER_ID_HASH, true);

    const credIds = await credTx.getCredentialsBySubject(alice.address, 0, 10);
    const credId = credIds[0];

    // 3. Verification
    const mockProof = {
      pA: [0, 0] as [any, any],
      pB: [[0, 0], [0, 0]] as [any, any],
      pC: [0, 0] as [any, any],
      publicSignals: [BigInt(ethers.keccak256(ethers.toUtf8Bytes("QmCredential123456789"))) % 21888242871839275222246405745257275088548364400416034343698204186575808495617n, 0, 0, 0, poseidon.F.toObject(issuerKeyHash)]
    };
    
    // We expect it to revert with InvalidProof because Groth16Verifier returns false, but we can measure the gas of a failing call or just bypass verifier.
    // Actually, setting verifier to address(0) will let us measure the logic gas + ~250k for actual groth16.
    await cvTx.setVerifier(ethers.ZeroAddress);
    const verifyTx = await cvTx.verifyCredential(credId, mockProof);
    const verifyReceipt = await verifyTx.wait();

    console.log("====================================");
    console.log("GAS REPORT");
    console.log("====================================");
    console.log(`Deployment (All Contracts): ${totalDeployGas}`);
    console.log(`Credential Issuance:        ${issueReceipt!.gasUsed}`);
    console.log(`Proof Verification (Logic): ${verifyReceipt!.gasUsed} (+ ~250k for Groth16 precompile)`);
    console.log("====================================");
}
main().catch(console.error);
