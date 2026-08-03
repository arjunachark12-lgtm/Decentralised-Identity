import { network } from "hardhat";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses.js";

async function main() {
  const { ethers } = await network.create();
  const [admin] = await ethers.getSigners();
  
  const idReg = await ethers.getContractAt("IdentityRegistry", DEPLOYED_ADDRESSES.identityRegistry);
  const didReg = await ethers.getContractAt("DIDRegistry", DEPLOYED_ADDRESSES.didRegistry);
  const cm = await ethers.getContractAt("CredentialManager", DEPLOYED_ADDRESSES.credentialManager);

  console.log("Fixing: Registering Admin Identity...");
  await (await idReg.connect(admin).registerIdentity("QmAdminId")).wait();
  
  console.log("Fixing: Creating Admin DID...");
  await (await didReg.connect(admin).createDID("QmAdminDID")).wait();

  console.log("Fixing: Granting ISSUER_ROLE to Admin...");
  await (await cm.connect(admin).grantRole(await cm.ISSUER_ROLE(), admin.address)).wait();
  
  console.log("Done. Admin is registered and has role.");
}
main().catch(console.error);
