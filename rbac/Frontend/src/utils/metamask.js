import { ethers } from 'ethers';

/**
 * Connect to MetaMask wallet
 */
export const connectWallet = async () => {
  if (!window.ethereum) {
    alert('Please install MetaMask!');
    return null;
  }
  try {
    const provider = new ethers.BrowserProvider(window.ethereum);
    const accounts = await provider.send('eth_requestAccounts', []);
    return accounts.length > 0 ? accounts[0] : null;
  } catch (err) {
    console.error('MetaMask connection error:', err);
    return null;
  }
};

/**
 * Get RBACManager contract instance
 */
export const getRBACManagerContract = (provider, address) => {
  const ABI = [
    // Role constants
    'function DEFAULT_ADMIN_ROLE() view returns (bytes32)',
    'function ISSUER_ROLE() view returns (bytes32)',
    'function VERIFIER_ROLE() view returns (bytes32)',
    'function REGISTRY_MANAGER_ROLE() view returns (bytes32)',
    'function CREDENTIAL_ADMIN_ROLE() view returns (bytes32)',
    'function DID_ADMIN_ROLE() view returns (bytes32)',
    // View functions
    'function hasRole(bytes32 role, address account) view returns (bool)',
    'function getRoleAdmin(bytes32 role) view returns (bytes32)',
    'function getAccountRoles(address account) view returns (bytes32[])',
    'function isAdmin(address account) view returns (bool)',
    // State-changing functions
    'function grantRole(bytes32 role, address account)',
    'function revokeRole(bytes32 role, address account)',
    'function renounceRole(bytes32 role)',
    'function batchGrantRoles(bytes32[] roles, address[] accounts)',
    // Events
    'event RoleGranted(bytes32 indexed role, address indexed account, address indexed grantedBy)',
    'event RoleRevoked(bytes32 indexed role, address indexed account, address indexed revokedBy)',
  ];
  return new ethers.Contract(address, ABI, provider);
};

/**
 * Decode bytes32 role to human-readable name
 */
export const decodeRoleName = (roleBytes32) => {
  const map = {
    [ethers.keccak256(ethers.toUtf8Bytes('DEFAULT_ADMIN_ROLE'))]: 'Admin',
    [ethers.keccak256(ethers.toUtf8Bytes('ISSUER_ROLE'))]: 'Issuer',
    [ethers.keccak256(ethers.toUtf8Bytes('VERIFIER_ROLE'))]: 'Verifier',
    [ethers.keccak256(ethers.toUtf8Bytes('REGISTRY_MANAGER_ROLE'))]: 'Registry Manager',
    [ethers.keccak256(ethers.toUtf8Bytes('CREDENTIAL_ADMIN_ROLE'))]: 'Credential Admin',
    [ethers.keccak256(ethers.toUtf8Bytes('DID_ADMIN_ROLE'))]: 'DID Admin',
  };
  return map[roleBytes32] || `Unknown (${roleBytes32.slice(0, 10)}...)`;
};

/**
 * Get role bytes32 from role name (e.g., "ISSUER" → ISSUER_ROLE)
 */
export const getRoleBytes32 = async (contract, roleName) => {
  const roleMap = {
    ISSUER: 'ISSUER_ROLE',
    VERIFIER: 'VERIFIER_ROLE',
    REGISTRY_MANAGER: 'REGISTRY_MANAGER_ROLE',
    CREDENTIAL_ADMIN: 'CREDENTIAL_ADMIN_ROLE',
    DID_ADMIN: 'DID_ADMIN_ROLE',
  };
  const fnName = roleMap[roleName];
  if (!fnName) throw new Error(`Unknown role: ${roleName}`);
  return await contract[fnName]();
};