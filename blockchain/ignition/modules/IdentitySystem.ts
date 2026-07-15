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
 *   # Local hardhat node
 *   npx hardhat ignition deploy ignition/modules/IdentitySystem.ts
 *
 *   # Sepolia testnet
 *   npx hardhat ignition deploy ignition/modules/IdentitySystem.ts --network sepolia
 *
 * The module returns all three contract instances so other modules can compose on top.
 */

import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const IdentitySystemModule = buildModule("IdentitySystemModule", (m) => {

  // ── Parameter: initialAdmin ──────────────────────────────────────────────
  //
  // In production, pass a multisig address:
  //   npx hardhat ignition deploy ... --parameters '{"initialAdmin":"0xYOUR_MULTISIG"}'
  //
  // Defaults to address(0) which will cause the constructor to revert with
  // ZeroAddress() — this forces you to explicitly provide a valid admin.
  // During local testing, Hardhat Ignition uses the first signer automatically,
  // so the default is safe for `npx hardhat ignition deploy` without flags.
  const initialAdmin = m.getParameter<string>(
    "initialAdmin",
    "0x0000000000000000000000000000000000000000"
  );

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
