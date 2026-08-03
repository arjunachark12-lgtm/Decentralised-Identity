import { network } from "hardhat";

async function main() {
  const { ethers } = await network.create();
  
  // Deploy a simple contract that has require(false)
  const factory = new ethers.ContractFactory(
      [ "function revertWithoutMessage() public pure", "function returnFalse() public pure returns (bool)" ],
      "0x608060405234801561001057600080fd5b50600436106100365760003560e01c806316279f551461003b578063a8a3064e14610055575b600080fd5b61004361006f565b604051901515815260200160405180910390f35b61006d610079565b005b600090565b60006000fdfea26469706673582212209d0c64df33dc7ec6a0f7c2f6048d8b9d36e2f1839e9432f83196edec1332007864736f6c634300081c0033",
      (await ethers.getSigners())[0]
  );
  
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  
  try {
      await contract.revertWithoutMessage.staticCall();
  } catch(e: any) {
      console.log("Revert error:", e.message);
  }
}
main().catch(console.error);
