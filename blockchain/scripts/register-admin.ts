import { network } from "hardhat";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses.js";

async function main() {
  const { ethers } = await network.create();
  const [admin] = await ethers.getSigners();
  console.log("Registering Admin: ");
  
  const idReg = await ethers.getContractAt("IdentityRegistry", DEPLOYED_ADDRESSES.identityRegistry);
  const didReg = await ethers.getContractAt("DIDRegistry", DEPLOYED_ADDRESSES.didRegistry);
  
  const isReg = await idReg.isRegistered(admin.address);
  if (!isReg) {
    console.log("Registering Identity...");
    await (await idReg.connect(admin).registerIdentity("QmAdminId")).wait();
  } else {
    console.log("Identity already registered.");
  }
  
  const isActive = await didReg.isDIDActive(admin.address);
  if (!isActive) {
    console.log("Creating DID...");
    await (await didReg.connect(admin).createDID("QmAdminDID")).wait();
  } else {
    console.log("DID already active.");
  }
  
  console.log("? Admin wallet is now fully eligible to issue credentials!");
}
main().catch(console.error);
