import { network } from "hardhat";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses.js";

async function main() {
  const { ethers } = await network.create();
  const [admin] = await ethers.getSigners();
  
  const cm = await ethers.getContractAt("CredentialManager", DEPLOYED_ADDRESSES.credentialManager);
  const tir = await ethers.getContractAt("TrustedIssuerRegistry", DEPLOYED_ADDRESSES.trustedIssuerRegistry);
  const idReg = await ethers.getContractAt("IdentityRegistry", DEPLOYED_ADDRESSES.identityRegistry);
  
  console.log(`Admin Address: ${admin.address}`);
  
  const hasRole = await cm.hasRole(await cm.ISSUER_ROLE(), admin.address);
  console.log(`1. Has ISSUER_ROLE: ${hasRole}`);
  
  const isActive = await idReg.isActive(admin.address);
  console.log(`2. Identity Active: ${isActive}`);
  
  const schemaHash1 = ethers.zeroPadValue("0x01", 32);
  const isTrusted = await tir.isIssuerTrustedForSchema(admin.address, schemaHash1);
  console.log(`3. Trusted for Schema 1: ${isTrusted}`);
  
  if (!isTrusted) {
     console.log("Fixing: Authorizing Admin for Schema 1...");
     await (await tir.connect(admin).addIssuer(admin.address, "Admin Issuer", 123, [schemaHash1])).wait();
     console.log("Done.");
  }
  if (!hasRole) {
     console.log("Fixing: Granting ISSUER_ROLE to Admin...");
     await (await cm.connect(admin).grantRole(await cm.ISSUER_ROLE(), admin.address)).wait();
     console.log("Done.");
  }
}
main().catch(console.error);
