import { ethers } from "ethers";

// Contract ABIs (minimal — only the functions we need)
const IDENTITY_REGISTRY_ABI = [
  "function registerIdentity(string calldata ipfsCid) external",
  "function identityExists(address wallet) external view returns (bool)",
  "function isActiveIdentity(address wallet) external view returns (bool)",
  "function isActive(address wallet) external view returns (bool)",
  "function canRegister(address wallet) external view returns (bool)",
  "function getIdentity(address wallet) external view returns (tuple(address owner, uint8 status, uint256 createdAt, uint256 updatedAt, bytes32 cidHash))",
  "function getWalletStatusSummary(address wallet) external view returns (bool exists, uint8 status, uint256 createdAt, uint256 updatedAt)",
  "function getIdentityCount() external view returns (uint256)",
  "event IdentityRegistered(address indexed wallet, bytes32 indexed cidHash, string ipfsCid, uint256 timestamp)",
];

const DID_REGISTRY_ABI = [
  "function createDID(string calldata didDocCid) external",
  "function toDIDString(address subject) external pure returns (string memory)",
  "function isDIDActive(address subject) external view returns (bool)",
  "function resolveDID(address subject) external view returns (tuple(address controller, bool deactivated, uint64 createdAt, uint64 updatedAt, bytes32 docHash))",
];

const CREDENTIAL_MANAGER_ABI = [
  "function issueCredential(address subject, bytes32 schemaHash, string calldata credentialCid, uint64 expiresAt) external returns (bytes32 credentialId)",
  "function revokeCredential(bytes32 credentialId) external",
  "function getCredential(bytes32 credentialId) external view returns (tuple(address issuer, uint8 status, uint64 issuedAt, address subject, uint64 expiresAt, bytes32 credentialHash, bytes32 schemaHash))",
  "function isCredentialValid(bytes32 credentialId) external view returns (bool)",
  "function getCredentialsBySubject(address subject, uint256 offset, uint256 limit) external view returns (bytes32[])",
];

const RBAC_MANAGER_ABI = [
  "function DEFAULT_ADMIN_ROLE() view returns (bytes32)",
  "function ISSUER_ROLE() view returns (bytes32)",
  "function VERIFIER_ROLE() view returns (bytes32)",
  "function REGISTRY_MANAGER_ROLE() view returns (bytes32)",
  "function CREDENTIAL_ADMIN_ROLE() view returns (bytes32)",
  "function DID_ADMIN_ROLE() view returns (bytes32)",
  "function hasRole(bytes32 role, address account) view returns (bool)",
  "function getAccountRoles(address account) view returns (bytes32[])",
  "function isAdmin(address account) external view returns (bool)",
  "function grantRole(bytes32 role, address account) external",
  "function revokeRole(bytes32 role, address account) external",
  "function batchGrantRoles(bytes32[] roles, address[] accounts) external",
];

// Default contract addresses (Hardhat localhost default)
const DEFAULT_ADDRESSES = {
  identityRegistry: import.meta.env.VITE_IDENTITY_REGISTRY_ADDRESS || "",
  didRegistry: import.meta.env.VITE_DID_REGISTRY_ADDRESS || "",
  credentialManager: import.meta.env.VITE_CREDENTIAL_MANAGER_ADDRESS || "",
  rbacManager: import.meta.env.VITE_RBAC_MANAGER_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3",
};

/**
 * Get a provider (read-only) or signer (for writes) from MetaMask
 */
export async function getProvider(withSigner = false) {
  if (!window.ethereum) throw new Error("MetaMask not installed");
  const provider = new ethers.BrowserProvider(window.ethereum);
  if (withSigner) {
    const signer = await provider.getSigner();
    return { provider, signer };
  }
  return { provider, signer: null };
}

/**
 * Get contract instances
 */
export function getContracts(providerOrSigner) {
  const addresses = { ...DEFAULT_ADDRESSES };

  return {
    identityRegistry: new ethers.Contract(
      addresses.identityRegistry,
      IDENTITY_REGISTRY_ABI,
      providerOrSigner
    ),
    didRegistry: new ethers.Contract(
      addresses.didRegistry,
      DID_REGISTRY_ABI,
      providerOrSigner
    ),
    credentialManager: new ethers.Contract(
      addresses.credentialManager,
      CREDENTIAL_MANAGER_ABI,
      providerOrSigner
    ),
    rbacManager: new ethers.Contract(
      addresses.rbacManager,
      RBAC_MANAGER_ABI,
      providerOrSigner
    ),
  };
}

/**
 * Role name → bytes32 mapping
 */
export const ROLE_NAMES = {
  admin: ethers.keccak256(ethers.toUtf8Bytes("DEFAULT_ADMIN_ROLE")),
  issuer: ethers.keccak256(ethers.toUtf8Bytes("ISSUER_ROLE")),
  verifier: ethers.keccak256(ethers.toUtf8Bytes("VERIFIER_ROLE")),
  registry_manager: ethers.keccak256(ethers.toUtf8Bytes("REGISTRY_MANAGER_ROLE")),
  credential_admin: ethers.keccak256(ethers.toUtf8Bytes("CREDENTIAL_ADMIN_ROLE")),
  did_admin: ethers.keccak256(ethers.toUtf8Bytes("DID_ADMIN_ROLE")),
};

/**
 * Decode bytes32 role to human-readable name
 */
export function decodeRoleName(roleBytes32) {
  const map = {
    [ROLE_NAMES.admin]: "Admin",
    [ROLE_NAMES.issuer]: "Issuer",
    [ROLE_NAMES.verifier]: "Verifier",
    [ROLE_NAMES.registry_manager]: "Registry Manager",
    [ROLE_NAMES.credential_admin]: "Credential Admin",
    [ROLE_NAMES.did_admin]: "DID Admin",
  };
  return map[roleBytes32] || `Unknown (${roleBytes32.slice(0, 10)}...)`;
}

/**
 * Connect wallet and return address
 */
export async function connectWallet() {
  if (!window.ethereum) {
    alert("Please install MetaMask!");
    return null;
  }
  try {
    const provider = new ethers.BrowserProvider(window.ethereum);
    const accounts = await provider.send("eth_requestAccounts", []);
    return accounts.length > 0 ? accounts[0] : null;
  } catch (err) {
    console.error("MetaMask connection error:", err);
    return null;
  }
}

/**
 * Register identity on-chain
 */
export async function registerIdentity(ipfsCid) {
  const { signer } = await getProvider(true);
  const contracts = getContracts(signer);
  const tx = await contracts.identityRegistry.registerIdentity(ipfsCid);
  await tx.wait();
  return tx.hash;
}

/**
 * Create DID on-chain
 */
export async function createDID(didDocCid) {
  const { signer } = await getProvider(true);
  const contracts = getContracts(signer);
  const tx = await contracts.didRegistry.createDID(didDocCid);
  await tx.wait();
  return tx.hash;
}

/**
 * Grant a role to an address
 */
export async function grantRole(roleName, targetAddress) {
  const { signer } = await getProvider(true);
  const contracts = getContracts(signer);
  const roleBytes = ROLE_NAMES[roleName.toLowerCase()];
  if (!roleBytes) throw new Error(`Unknown role: ${roleName}`);
  const tx = await contracts.rbacManager.grantRole(roleBytes, targetAddress);
  await tx.wait();
  return tx.hash;
}

/**
 * Check if an address has a specific role
 */
export async function hasRole(roleName, address) {
  const { provider } = await getProvider(false);
  const contracts = getContracts(provider);
  const roleBytes = ROLE_NAMES[roleName.toLowerCase()];
  if (!roleBytes) return false;
  return contracts.rbacManager.hasRole(roleBytes, address);
}

/**
 * Get all roles for an address
 */
export async function getAccountRoles(address) {
  const { provider } = await getProvider(false);
  const contracts = getContracts(provider);
  const roleIds = await contracts.rbacManager.getAccountRoles(address);
  return roleIds.map(decodeRoleName);
}

/**
 * Get identity data for a wallet
 */
export async function getIdentity(address) {
  const { provider } = await getProvider(false);
  const contracts = getContracts(provider);
  const exists = await contracts.identityRegistry.identityExists(address);
  if (!exists) return null;
  const identity = await contracts.identityRegistry.getIdentity(address);
  return {
    owner: identity.owner,
    status: ["None", "Active", "Suspended", "Revoked"][identity.status],
    createdAt: new Date(Number(identity.createdAt) * 1000).toLocaleDateString(),
    updatedAt: new Date(Number(identity.updatedAt) * 1000).toLocaleDateString(),
    cidHash: identity.cidHash,
  };
}

/**
 * Get credentials issued to a subject
 */
export async function getCredentialsBySubject(address) {
  const { provider } = await getProvider(false);
  const contracts = getContracts(provider);
  const ids = await contracts.credentialManager.getCredentialsBySubject(address, 0, 100);
  const credentials = [];
  for (const id of ids) {
    try {
      const cred = await contracts.credentialManager.getCredential(id);
      credentials.push({
        id,
        issuer: cred.issuer,
        status: ["None", "Active", "Revoked"][cred.status],
        issuedAt: new Date(Number(cred.issuedAt) * 1000).toLocaleDateString(),
        subject: cred.subject,
        expiresAt: cred.expiresAt > 0 ? new Date(Number(cred.expiresAt) * 1000).toLocaleDateString() : "Never",
        schemaHash: cred.schemaHash,
      });
    } catch (e) {
      // skip invalid
    }
  }
  return credentials;
}

/**
 * Issue a credential
 */
export async function issueCredential(subject, schemaHash, credentialCid, expiresAt = 0) {
  const { signer } = await getProvider(true);
  const contracts = getContracts(signer);
  const tx = await contracts.credentialManager.issueCredential(subject, schemaHash, credentialCid, expiresAt);
  const receipt = await tx.wait();
  // Get the credentialId from the event
  const event = receipt.logs.find(
    (log) => log.topics[0] === ethers.id("CredentialIssued(bytes32,address,address,bytes32,string,uint64,uint256)")
  );
  return { txHash: tx.hash, receipt };
}

/**
 * Verify a credential
 */
export async function verifyCredential(credentialId) {
  const { provider } = await getProvider(false);
  const contracts = getContracts(provider);
  return contracts.credentialManager.isCredentialValid(credentialId);
}