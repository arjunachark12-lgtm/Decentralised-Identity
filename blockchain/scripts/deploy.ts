/// =============================================================================
///  Deploy IdentityRegistry to a running Hardhat node
/// =============================================================================
///
///  Prerequisites:
///    1. Start the node first:  npx hardhat node
///    2. Then deploy:           npx hardhat run scripts/deploy.ts
///
///  This deploys to the persistent HTTP node (port 8545) that MetaMask
///  can connect to — NOT the in-memory simulated chain.
/// =============================================================================

import { network } from "hardhat";

// Connect to the localhost HTTP network (the running Hardhat node)
const { ethers } = await network.connect("localhost", "l1");

console.log("\n📦 Deploying IdentityRegistry to Hardhat node (localhost:8545)...\n");

const [deployer] = await ethers.getSigners();
console.log(`  Deployer address : ${deployer.address}`);

const balance = await ethers.provider.getBalance(deployer.address);
console.log(`  Deployer balance : ${ethers.formatEther(balance)} ETH`);

// Deploy the contract
const IdentityRegistry = await ethers.getContractFactory("IdentityRegistry");
const contract = await IdentityRegistry.deploy();
await contract.waitForDeployment();

const address = await contract.getAddress();
console.log(`\n  ✅ IdentityRegistry deployed at: ${address}`);
console.log(`\n  📋 Save this address — you need it to interact via MetaMask.\n`);

// Register a test identity from the deployer account (Account #0)
console.log("  📝 Registering test identity from deployer wallet...\n");
const tx = await contract.registerIdentity(
  "Satyam Krishna",
  "satyam@example.com",
  "QmExampleCID123"
);
const receipt = await tx.wait();

console.log(`  ✅ Identity registered!`);
console.log(`     TX Hash  : ${tx.hash}`);
console.log(`     Gas Used : ${receipt!.gasUsed.toString()}`);
console.log(`     Block    : ${receipt!.blockNumber}`);

// Verify by trying to register again (should fail)
console.log(`\n  🧪 Negative test: re-register same wallet...`);
try {
  await contract.registerIdentity("Duplicate", "dup@test.com", "");
  console.log("     ❌ FAIL: Should have reverted");
} catch (error: any) {
  if (error.message.includes("AlreadyRegistered")) {
    console.log("     ✅ PASS: Correctly reverted with AlreadyRegistered");
  } else {
    console.log(`     ❌ FAIL: Wrong error: ${error.message.substring(0, 80)}`);
  }
}

console.log(`\n${"─".repeat(60)}`);
console.log(`  METAMASK VERIFICATION INFO`);
console.log(`${"─".repeat(60)}`);
console.log(`  Network RPC URL  : http://127.0.0.1:8545`);
console.log(`  Chain ID         : 31337`);
console.log(`  Contract Address : ${address}`);
console.log(`  Deployer Account : ${deployer.address}`);
console.log(`${"─".repeat(60)}\n`);
