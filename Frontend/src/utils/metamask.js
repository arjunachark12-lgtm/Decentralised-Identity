import { ethers } from "ethers";

export const connectWallet = async () => {
  // Check if MetaMask is installed
  if (!window.ethereum) {
    alert("MetaMask is not installed. Please install MetaMask to continue.");
    return null;
  }

  try {
    const provider = new ethers.BrowserProvider(window.ethereum);

    // Request wallet connection
    const accounts = await provider.send("eth_requestAccounts", []);

    return accounts[0];
  } catch (error) {
    console.error("MetaMask Error:", error);

    // User rejected the request
    if (error.code === 4001) {
      alert("You rejected the MetaMask connection request.");
    } else {
      alert("Failed to connect to MetaMask.");
    }

    return null;
  }
};