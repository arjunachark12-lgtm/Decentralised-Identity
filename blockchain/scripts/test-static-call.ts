import { network } from "hardhat";

async function main() {
  const { ethers } = await network.create();
  
  const factory = new ethers.ContractFactory(
      [ "function modifyState() public returns (bool)" ],
      "0x608060405234801561001057600080fd5b506004361061002b5760003560e01c8063704b6c0214610030575b600080fd5b61004861004a565b604051901515815260200160405180910390f35b6001600055600190565b60006000fdfea26469706673582212209d0c64df33dc7ec6a0f7c2f6048d8b9d36e2f1839e9432f83196edec1332007864736f6c634300081c0033",
      (await ethers.getSigners())[0]
  );
  
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  
  try {
      await contract.modifyState.staticCall();
  } catch(e: any) {
      console.log("Static call on state modification threw:", e.message);
  }
}
main().catch(console.error);
