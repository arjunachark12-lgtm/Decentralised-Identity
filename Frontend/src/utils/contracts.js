import { ethers } from "ethers";
import { getProvider, getSigner } from "./metamask";

const IDENTITY_REGISTRY_ADDRESS = import.meta.env.VITE_IDENTITY_REGISTRY_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const DID_REGISTRY_ADDRESS = import.meta.env.VITE_DID_REGISTRY_ADDRESS || "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";
const CREDENTIAL_MANAGER_ADDRESS = import.meta.env.VITE_CREDENTIAL_MANAGER_ADDRESS || "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0";

const IDENTITY_REGISTRY_ABI = [
  "function canRegister(address wallet) view returns (bool)",
  "function isActiveIdentity(address wallet) view returns (bool)",
  "function isRegistered(address wallet) view returns (bool)",
  "function getIdentityStatus(address wallet) view returns (uint8)",
  "function getIdentityCount() view returns (uint256)",
  "function registerIdentity(string ipfsCid)",
];

const DID_REGISTRY_ABI = [
  "function createDID(string didDocCid)",
  "function toDIDString(address subject) view returns (string)",
  "function isDIDActive(address subject) view returns (bool)",
  "function resolveDID(address subject) view returns (address controller, bool deactivated, uint64 createdAt, uint64 updatedAt, bytes32 docHash)",
];

const CREDENTIAL_MANAGER_ABI = [
  "function issueCredential(address subject, bytes32 schemaHash, string credentialCid, uint64 expiresAt) returns (bytes32)",
  "function getCredential(bytes32 credentialId) view returns (address issuer, uint8 status, uint64 issuedAt, address subject, uint64 expiresAt, bytes32 credentialHash, bytes32 schemaHash)",
  "function isCredentialValid(bytes32 credentialId) view returns (bool)",
  "function getCredentialsBySubject(address subject) view returns (bytes32[])",
];

export const identityStatusMap = ["Active", "Suspended", "Revoked"];
export const credentialStatusMap = ["Active", "Revoked"];

export const EXPECTED_CHAIN_ID = import.meta.env.VITE_CHAIN_ID || "0x7a69";

const CHAIN_NAMES = {
  "0x1": "Ethereum Mainnet",
  "0x5": "Goerli",
  "0xaa36a7": "Sepolia",
  "0x89": "Polygon",
  "0x13881": "Mumbai",
  "0x539": "Localhost",
  "0x7a69": "Hardhat Localhost",
  "0x61": "BSC Testnet",
};

export const getNetworkName = (chainId) => {
  return CHAIN_NAMES[chainId] || (chainId ? `Chain ${chainId}` : "Unknown network");
};

export const isExpectedNetwork = (chainId) => {
  if (!chainId) return true;
  return chainId === EXPECTED_CHAIN_ID;
};

export const getIdentityRegistry = (signerOrProvider) =>
  new ethers.Contract(IDENTITY_REGISTRY_ADDRESS, IDENTITY_REGISTRY_ABI, signerOrProvider);

export const getDIDRegistry = (signerOrProvider) =>
  new ethers.Contract(DID_REGISTRY_ADDRESS, DID_REGISTRY_ABI, signerOrProvider);

export const getCredentialManager = (signerOrProvider) =>
  new ethers.Contract(CREDENTIAL_MANAGER_ADDRESS, CREDENTIAL_MANAGER_ABI, signerOrProvider);

export const getContracts = async (withSigner = true) => {
  const signerOrProvider = withSigner ? await getSigner() : await getProvider();
  return {
    identityRegistry: getIdentityRegistry(signerOrProvider),
    didRegistry: getDIDRegistry(signerOrProvider),
    credentialManager: getCredentialManager(signerOrProvider),
  };
};

export const parseDidSubject = (didOrAddress) => {
  if (!didOrAddress) return null;
  const normalized = didOrAddress.trim();
  if (normalized.toLowerCase().startsWith("did:ethr:")) {
    return normalized.slice(9);
  }
  return normalized;
};

export const schemaHashFromText = (schemaText) =>
  ethers.keccak256(ethers.toUtf8Bytes(schemaText || ""));

export const formatDidString = (address) =>
  `did:ethr:${address.toLowerCase()}`;

export const normalizeAddress = (address) => {
  try {
    return ethers.getAddress(address);
  } catch {
    return null;
  }
};
