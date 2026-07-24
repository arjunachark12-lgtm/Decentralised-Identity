import { ethers } from "ethers";

const ensureEthereum = () => {
  if (!window.ethereum) {
    throw new Error("MetaMask is not installed. Please install MetaMask to continue.");
  }
  return window.ethereum;
};

export const getProvider = () => {
  const ethereum = ensureEthereum();
  return new ethers.BrowserProvider(ethereum);
};

export const getSigner = async () => {
  const provider = getProvider();
  return provider.getSigner();
};

export const getConnectedAccounts = async () => {
  if (!window.ethereum) return [];
  try {
    return (await window.ethereum.request({ method: "eth_accounts" })) || [];
  } catch (error) {
    console.error("Error fetching connected accounts:", error);
    return [];
  }
};

export const getCurrentAccount = async () => {
  const accounts = await getConnectedAccounts();
  return accounts[0] || null;
};

export const getChainId = async () => {
  if (!window.ethereum) return null;
  try {
    return await window.ethereum.request({ method: "eth_chainId" });
  } catch (error) {
    console.error("Error fetching chain ID:", error);
    return null;
  }
};

export const connectWallet = async () => {
  try {
    const ethereum = ensureEthereum();
    const accounts = await ethereum.request({ method: "eth_requestAccounts" });
    return accounts[0] || null;
  } catch (error) {
    console.error("MetaMask Error:", error);

    if (error?.code === 4001) {
      alert("You rejected the MetaMask connection request.");
    } else {
      alert("Failed to connect to MetaMask.");
    }

    return null;
  }
};
