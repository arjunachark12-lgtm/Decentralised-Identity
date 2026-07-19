/**
 * @file   IdentitySystem.ts
 * @notice Hardhat Ignition module — deploys the full Identity System.
 *
 * Deployment order (required by constructor dependencies):
 *   1. IdentityRegistry(initialAdmin)
 *   2. DIDRegistry(identityRegistry, initialAdmin)
 *   3. CredentialManager(identityRegistry, didRegistry, initialAdmin)
 *
 * Post-deployment role grants:
 *   • REGISTRY_MANAGER_ROLE → deployer (already granted by IdentityRegistry constructor)
 *   • DID_ADMIN_ROLE        → deployer (already granted by DIDRegistry constructor)
 *   • ISSUER_ROLE           → optional; add addresses via grantRole() after deployment
 *   • CREDENTIAL_ADMIN_ROLE → deployer (already granted by CredentialManager constructor)
 *
 * Usage:
 *   # Local hardhat node (initialAdmin = first Hardhat test account)
 *   npx hardhat ignition deploy ignition/modules/IdentitySystem.ts
 *
 *   # Sepolia testnet (initialAdmin = deployer wallet from PRIVATE_KEY in .env)
 *   npx hardhat ignition deploy ./ignition/modules/IdentitySystem.ts --network sepolia
 *
 *   # Override admin (e.g. multisig) without editing this file:
 *   npx hardhat ignition deploy ./ignition/modules/IdentitySystem.ts --network sepolia \
 *     --parameters ./ignition/parameters.json
 *
 * The module returns all three contract instances so other modules can compose on top.
 */

import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const IdentitySystemModule = buildModule("IdentitySystemModule", (m) => {

  // ── Parameter: initialAdmin ──────────────────────────────────────────────
  //
  // Defaults to the deployer account (account index 0), which is the wallet
  // derived from PRIVATE_KEY in your .env file on live networks, or the first
  // Hardhat test account on local nodes.
  //
  // No manual parameter passing required for standard deployments.
  //
  // To override (e.g. production multisig):
  //   1. Update ignition/parameters.json with the multisig address
  //   2. Pass:  --parameters ./ignition/parameters.json
  //
  // m.getAccount(0) resolves at deployment time — no secrets in any file.
  const deployerAccount = m.getAccount(0);
  const initialAdmin = m.getParameter<string>("initialAdmin", deployerAccount as unknown as string);

  // ── Step 1: IdentityRegistry ────────────────────────────────────────────
  const identityRegistry = m.contract("IdentityRegistry", [initialAdmin], {
    id: "IdentityRegistry",
  });

  // ── Step 2: DIDRegistry ─────────────────────────────────────────────────
  //   Depends on IdentityRegistry being deployed first.
  const didRegistry = m.contract("DIDRegistry", [identityRegistry, initialAdmin], {
    id:    "DIDRegistry",
    after: [identityRegistry],
  });

  // ── Step 3: CredentialManager ────────────────────────────────────────────
  //   Depends on both IdentityRegistry and DIDRegistry.
  const credentialManager = m.contract(
    "CredentialManager",
    [identityRegistry, didRegistry, initialAdmin],
    {
      id:    "CredentialManager",
      after: [identityRegistry, didRegistry],
    }
  );

  // Return all three for use by dependant modules / scripts
  return { identityRegistry, didRegistry, credentialManager };
});

export default IdentitySystemModule;
