import { ethers } from 'ethers';

const rpcUrl = "http://127.0.0.1:8545";
const provider = new ethers.JsonRpcProvider(rpcUrl);

async function main() {
  const blockNumber = await provider.getBlockNumber();
  console.log("Latest block:", blockNumber);
  
  for (let i = blockNumber; i > Math.max(0, blockNumber - 5); i--) {
    const block = await provider.getBlock(i, true);
    for (const txHash of block.transactions) {
      const tx = await provider.getTransaction(txHash);
      const receipt = await provider.getTransactionReceipt(txHash);
      console.log(`Block ${i} - Tx ${txHash}`);
      console.log(`Gas used: ${receipt.gasUsed.toString()}`);
      console.log(`To: ${tx.to}`);
      console.log(`Data: ${tx.data}`);
    }
  }
}

main().catch(console.error);
