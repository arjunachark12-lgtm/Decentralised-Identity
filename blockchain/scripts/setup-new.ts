import { network } from "hardhat";
import { DEPLOYED_ADDRESSES } from "../config/deployedAddresses.js";

async function main() {
  const { ethers } = await network.create();
  const [admin] = await ethers.getSigners();
  
  const schemaHash1 = ethers.zeroPadValue("0x01", 32);
  
  const sr = await ethers.getContractAt("SchemaRegistry", DEPLOYED_ADDRESSES.schemaRegistry);
  const tir = await ethers.getContractAt("TrustedIssuerRegistry", DEPLOYED_ADDRESSES.trustedIssuerRegistry);

  console.log("Registering Schema 1...");
  try {
      await (await sr.connect(admin).addSchema(schemaHash1, "Test Schema")).wait();
  } catch(e: any) { console.log(e.message) }

  console.log("Authorizing Admin...");
  try {
      await (await tir.connect(admin).addIssuer(admin.address, "Admin", 123, [schemaHash1])).wait();
  } catch(e: any) { console.log(e.message) }
  
  console.log("Done. Trust chain fixed.");
}
main().catch(console.error);
