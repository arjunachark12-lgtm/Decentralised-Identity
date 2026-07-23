/**
 * @file   config/deployedAddresses.ts
 * @notice Single source of truth for all deployed Sepolia contract addresses.
 *
 * These addresses are read from the Hardhat Ignition deployment artifact at:
 *   ignition/deployments/chain-11155111/deployed_addresses.json
 *
 * They are reproduced here as TypeScript exports so scripts can import them
 * without parsing JSON files at runtime, and teammates get IntelliSense on
 * the address names.
 *
 * ⚠️  If you redeploy any contract, update both this file AND the Ignition
 *     artifact (which is updated automatically by `ignition deploy`).
 *
 * Chain: Ethereum Sepolia (chainId 11155111)
 * Module: IdentitySystemModule
 */

// ──────────────────────────────────────────────────────────────────────────────
//  Sepolia Deployed Addresses
//  Source: ignition/deployments/chain-11155111/deployed_addresses.json
// ──────────────────────────────────────────────────────────────────────────────

export const IDENTITY_REGISTRY_ADDRESS =
  "0x30b1600e530079C0A4842EedA9113C78c214AA42";

export const DID_REGISTRY_ADDRESS =
  "0xCCC321342895B15c3781DE3f22811722A6058A91";

export const CREDENTIAL_MANAGER_ADDRESS =
  "0x6d1aE0A4Aa694B7315AA531B6f647c5E9cCb379F";

// ──────────────────────────────────────────────────────────────────────────────
//  Convenience object — useful for iteration or logging
// ──────────────────────────────────────────────────────────────────────────────

export const DEPLOYED_ADDRESSES = {
  IdentityRegistry:  IDENTITY_REGISTRY_ADDRESS,
  DIDRegistry:       DID_REGISTRY_ADDRESS,
  CredentialManager: CREDENTIAL_MANAGER_ADDRESS,
} as const;
