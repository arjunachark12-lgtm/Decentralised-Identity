import { network } from "hardhat";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses";
import * as dotenv from "dotenv";

dotenv.config();

// Connect to the target network
const { ethers } = await network.connect(network.name, "l1");

console.log(`\n📦 Deploying V1.1 Validation Architecture to ${network.name}...\n`);

const [deployer] = await ethers.getSigners();
console.log(`  Deployer address : ${deployer.address}`);

const balance = await ethers.provider.getBalance(deployer.address);
console.log(`  Deployer balance : ${ethers.formatEther(balance)} ETH\n`);

const credMgrAddr = DEPLOYED_ADDRESSES.CredentialManager;
const electionCommission = process.env.ELECTION_COMMISSION_ADDRESS || deployer.address;

console.log(`  Dependencies:`);
console.log(`    CredentialManager   : ${credMgrAddr}`);
console.log(`    Election Commission : ${electionCommission}\n`);

// 1. SchemaRegistry
const SchemaRegistry = await ethers.getContractFactory("SchemaRegistry");
const schemaReg = await SchemaRegistry.deploy(deployer.address);
await schemaReg.waitForDeployment();
const schemaRegAddr = await schemaReg.getAddress();
console.log(`  ✅ SchemaRegistry deployed at: ${schemaRegAddr}`);

// Setup default schemas
const VOTER_ID_HASH = ethers.keccak256(ethers.toUtf8Bytes("VoterIDCard"));
await (await schemaReg.addSchema(VOTER_ID_HASH, "VoterIDCard")).wait();
console.log(`     -> Registered 'VoterIDCard' schema`);

// 2. TrustedIssuerRegistry
const TrustedIssuerRegistry = await ethers.getContractFactory("TrustedIssuerRegistry");
const issuerReg = await TrustedIssuerRegistry.deploy(schemaRegAddr, deployer.address);
await issuerReg.waitForDeployment();
const issuerRegAddr = await issuerReg.getAddress();
console.log(`  ✅ TrustedIssuerRegistry deployed at: ${issuerRegAddr}`);

// Setup Election Commission (Using a mock issuerKeyHash for V2 testing: 123)
const mockIssuerKeyHash = 123n;
await (await issuerReg.addIssuer(electionCommission, "Election Commission", mockIssuerKeyHash, [VOTER_ID_HASH])).wait();
console.log(`     -> Registered Election Commission for VoterIDCard schema with mock KeyHash`);

// 3. CredentialVerifier
const CredentialVerifier = await ethers.getContractFactory("CredentialVerifier");
const verifier = await CredentialVerifier.deploy(
  credMgrAddr,
  issuerRegAddr,
  deployer.address
);
await verifier.waitForDeployment();
const verifierAddr = await verifier.getAddress();
console.log(`  ✅ CredentialVerifier deployed at: ${verifierAddr}\n`);

console.log(`  📋 Action Required: Update config/deployedAddresses.ts with:`);
console.log(`     SchemaRegistry:        "${schemaRegAddr}"`);
console.log(`     TrustedIssuerRegistry: "${issuerRegAddr}"`);
console.log(`     CredentialVerifier:    "${verifierAddr}"\n`);
