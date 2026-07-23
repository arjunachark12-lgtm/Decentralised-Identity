/**
 * @file   scripts/check-roles.ts
 * @notice Pre-flight check before running test-ipfs-flow.ts.
 *
 * Reads the live Sepolia state and confirms:
 *   1. Wallet identity status in IdentityRegistry
 *   2. DID status in DIDRegistry
 *   3. ISSUER_ROLE on CredentialManager
 *
 * Usage:
 *   npx hardhat run scripts/check-roles.ts --network sepolia
 */

import * as dotenv from "dotenv";
dotenv.config();

import { network } from "hardhat";

const { ethers } = await network.connect("sepolia", "l1");

// ── Addresses from config/deployedAddresses.ts (inlined to keep script standalone) ──
const IDENTITY_REGISTRY_ADDRESS  = "0x30b1600e530079C0A4842EedA9113C78c214AA42";
const DID_REGISTRY_ADDRESS       = "0xCCC321342895B15c3781DE3f22811722A6058A91";
const CREDENTIAL_MANAGER_ADDRESS = "0x6d1aE0A4Aa694B7315AA531B6f647c5E9cCb379F";

const IDENTITY_REGISTRY_ABI = [
  "function isActive(address) external view returns (bool)",
] as const;

const DID_REGISTRY_ABI = [
  "function isDIDActive(address) external view returns (bool)",
] as const;

const CREDENTIAL_MANAGER_ABI = [
  "function ISSUER_ROLE() external view returns (bytes32)",
  "function DEFAULT_ADMIN_ROLE() external view returns (bytes32)",
  "function CREDENTIAL_ADMIN_ROLE() external view returns (bytes32)",
  "function hasRole(bytes32 role, address account) external view returns (bool)",
] as const;

// ── Connect ───────────────────────────────────────────────────────────────────
const [signer] = await ethers.getSigners();
const balance  = await ethers.provider.getBalance(signer.address);

const identityRegistry  = new ethers.Contract(IDENTITY_REGISTRY_ADDRESS,  IDENTITY_REGISTRY_ABI,  signer);
const didRegistry       = new ethers.Contract(DID_REGISTRY_ADDRESS,       DID_REGISTRY_ABI,       signer);
const credentialManager = new ethers.Contract(CREDENTIAL_MANAGER_ADDRESS, CREDENTIAL_MANAGER_ABI, signer);

// ── Read roles ────────────────────────────────────────────────────────────────
const ISSUER_ROLE          = await credentialManager.ISSUER_ROLE();
const DEFAULT_ADMIN_ROLE   = await credentialManager.DEFAULT_ADMIN_ROLE();
const CREDENTIAL_ADMIN_ROLE = await credentialManager.CREDENTIAL_ADMIN_ROLE();

const isActive      = await identityRegistry.isActive(signer.address);
const isDIDActive   = await didRegistry.isDIDActive(signer.address);
const isIssuer      = await credentialManager.hasRole(ISSUER_ROLE, signer.address);
const isAdmin       = await credentialManager.hasRole(DEFAULT_ADMIN_ROLE, signer.address);
const isCredAdmin   = await credentialManager.hasRole(CREDENTIAL_ADMIN_ROLE, signer.address);

// ── Output ────────────────────────────────────────────────────────────────────
const D = "=".repeat(50);
console.log(`\n${D}`);
console.log("  PRE-FLIGHT ROLE CHECK");
console.log(D);
console.log(`\n  Wallet  : ${signer.address}`);
console.log(`  Balance : ${ethers.formatEther(balance)} ETH`);
console.log(`\n  IdentityRegistry  : ${IDENTITY_REGISTRY_ADDRESS}`);
console.log(`  DIDRegistry       : ${DID_REGISTRY_ADDRESS}`);
console.log(`  CredentialManager : ${CREDENTIAL_MANAGER_ADDRESS}`);
console.log(`\n  ${"-".repeat(46)}`);
console.log(`  Check                     Result`);
console.log(`  ${"-".repeat(46)}`);
console.log(`  Identity Active           ${isActive      ? "✓  YES" : "✗  NO  ← needs registerIdentity()"}`);
console.log(`  DID Active                ${isDIDActive   ? "✓  YES" : "✗  NO  ← needs createDID()"}`);
console.log(`  ISSUER_ROLE               ${isIssuer      ? "✓  YES" : "✗  NO  ← needs grantRole() from admin"}`);
console.log(`  DEFAULT_ADMIN_ROLE        ${isAdmin       ? "✓  YES" : "✗  NO"}`);
console.log(`  CREDENTIAL_ADMIN_ROLE     ${isCredAdmin   ? "✓  YES" : "✗  NO"}`);
console.log(`  ${"-".repeat(46)}`);

const allGood = isActive && isDIDActive && isIssuer;
if (allGood) {
  console.log(`\n  ✓  All checks passed. Safe to run test-ipfs-flow.ts\n`);
} else {
  console.log(`\n  ✗  One or more checks failed. Fix the items above before running`);
  console.log(`     the integration test.\n`);

  if (!isIssuer && isAdmin) {
    console.log("  FIX: Grant ISSUER_ROLE from this admin wallet:");
    console.log(`       credentialManager.grantRole("${ISSUER_ROLE}", "${signer.address}")`);
    console.log(`  Run: npx hardhat run scripts/grant-issuer-role.ts --network sepolia\n`);
  }
}
console.log(`${D}\n`);
