/**
 * @file   scripts/grant-issuer-role.ts
 * @notice Grants ISSUER_ROLE to the deployer wallet on CredentialManager.
 *
 * The caller MUST hold DEFAULT_ADMIN_ROLE (which the deployer was granted at
 * construction time). Run this once before the integration test.
 *
 * Usage:
 *   npx hardhat run scripts/grant-issuer-role.ts --network sepolia
 */

import * as dotenv from "dotenv";
dotenv.config();

import { network } from "hardhat";

const { ethers } = await network.connect("sepolia", "l1");

const CREDENTIAL_MANAGER_ADDRESS = "0x6d1aE0A4Aa694B7315AA531B6f647c5E9cCb379F";

const CREDENTIAL_MANAGER_ABI = [
  "function ISSUER_ROLE() external view returns (bytes32)",
  "function hasRole(bytes32 role, address account) external view returns (bool)",
  "function grantRole(bytes32 role, address account) external",
] as const;

const [signer] = await ethers.getSigners();
const cm = new ethers.Contract(CREDENTIAL_MANAGER_ADDRESS, CREDENTIAL_MANAGER_ABI, signer);

const ISSUER_ROLE = await cm.ISSUER_ROLE();
const already = await cm.hasRole(ISSUER_ROLE, signer.address);

if (already) {
  console.log(`\n  ✓  ${signer.address} already holds ISSUER_ROLE. Nothing to do.\n`);
} else {
  console.log(`\n  Granting ISSUER_ROLE to ${signer.address} ...`);
  const tx = await cm.grantRole(ISSUER_ROLE, signer.address);
  const receipt = await tx.wait(1);
  console.log(`  ✓  Granted!`);
  console.log(`     Tx   : ${receipt!.hash}`);
  console.log(`     Block: ${receipt!.blockNumber}`);
  console.log(`     Gas  : ${receipt!.gasUsed.toString()}\n`);
}
