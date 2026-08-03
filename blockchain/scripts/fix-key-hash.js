const circomlibjs = require("circomlibjs");
const { network } = require("hardhat");
const { DEPLOYED_ADDRESSES } = require("../config/deployedAddresses.js");

async function main() {
  const poseidon = await circomlibjs.buildPoseidon();
  const eddsa = await circomlibjs.buildEddsa();
  const F = poseidon.F;
  
  const issuerPrvKey = new Uint8Array(32);
  issuerPrvKey[31] = 1;
  const issuerPubKey = eddsa.prv2pub(issuerPrvKey);
  const issuerKeyHash = poseidon([issuerPubKey[0], issuerPubKey[1]]);
  const hashStr = F.toObject(issuerKeyHash).toString();
  console.log("Real Issuer Key Hash:", hashStr);

  const { ethers } = await network.create();
  const [admin] = await ethers.getSigners();
  
  const tir = await ethers.getContractAt("TrustedIssuerRegistry", DEPLOYED_ADDRESSES.trustedIssuerRegistry);
  
  // Update issuer with correct key hash
  console.log("Removing old issuer...");
  try {
      await (await tir.connect(admin).removeIssuer(admin.address)).wait();
  } catch(e) {}
  
  const schemaHash1 = ethers.zeroPadValue("0x01", 32);
  console.log("Adding issuer with correct key hash...");
  await (await tir.connect(admin).addIssuer(admin.address, "Admin", hashStr, [schemaHash1])).wait();
  
  console.log("Done! Issuer key hash fixed.");
}
main().catch(console.error);
