import { ethers } from "hardhat";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses.js";

async function main() {
  const { ethers } = await import("hardhat");
  const [admin] = await ethers.getSigners();
  
  const cm = await ethers.getContractAt("CredentialManager", DEPLOYED_ADDRESSES.credentialManager);
  const tir = await ethers.getContractAt("TrustedIssuerRegistry", DEPLOYED_ADDRESSES.trustedIssuerRegistry);
  const idReg = await ethers.getContractAt("IdentityRegistry", DEPLOYED_ADDRESSES.identityRegistry);
  
  console.log("Admin: ");
  console.log("Admin has ISSUER_ROLE: ");
  console.log("Admin isActive Identity: ");
  console.log("Admin trusted for schema 1: ");
  console.log("Admin trusted for schema 123: ");
}
main().catch(console.error);
