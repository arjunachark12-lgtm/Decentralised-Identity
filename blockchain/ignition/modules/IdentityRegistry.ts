import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/// Hardhat Ignition deployment module for IdentityRegistry.
///
/// Deploys the core identity contract to whichever network
/// you target (local Hardhat, Sepolia, etc).
///
/// Usage:
///   npx hardhat ignition deploy ignition/modules/IdentityRegistry.ts
///   npx hardhat ignition deploy --network sepolia ignition/modules/IdentityRegistry.ts
export default buildModule("IdentityRegistryModule", (m) => {
  const identityRegistry = m.contract("IdentityRegistry");

  return { identityRegistry };
});
