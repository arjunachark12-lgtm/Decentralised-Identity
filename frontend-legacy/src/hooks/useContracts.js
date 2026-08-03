/**
 * useContracts.js
 * Returns ethers Contract instances for all three smart contracts.
 * Reads contract addresses from environment variables (see .env.example).
 *
 * Usage:
 *   const { identityRegistry, didRegistry, credentialManager } = useContracts(signer);
 */
import { useMemo } from "react";
import { Contract } from "ethers";

import IdentityRegistryABI  from "../contracts/IdentityRegistry.json";
import DIDRegistryABI       from "../contracts/DIDRegistry.json";
import CredentialManagerABI from "../contracts/CredentialManager.json";

// Contract addresses — set these in your .env file:
//   VITE_IDENTITY_REGISTRY_ADDRESS=0x...
//   VITE_DID_REGISTRY_ADDRESS=0x...
//   VITE_CREDENTIAL_MANAGER_ADDRESS=0x...
const IDENTITY_REGISTRY_ADDRESS  = import.meta.env.VITE_IDENTITY_REGISTRY_ADDRESS  ?? "";
const DID_REGISTRY_ADDRESS       = import.meta.env.VITE_DID_REGISTRY_ADDRESS       ?? "";
const CREDENTIAL_MANAGER_ADDRESS = import.meta.env.VITE_CREDENTIAL_MANAGER_ADDRESS ?? "";

export function useContracts(signerOrProvider) {
  return useMemo(() => {
    if (!signerOrProvider) return {};

    const identityRegistry = new Contract(
      IDENTITY_REGISTRY_ADDRESS,
      IdentityRegistryABI.abi,
      signerOrProvider
    );

    const didRegistry = new Contract(
      DID_REGISTRY_ADDRESS,
      DIDRegistryABI.abi,
      signerOrProvider
    );

    const credentialManager = new Contract(
      CREDENTIAL_MANAGER_ADDRESS,
      CredentialManagerABI.abi,
      signerOrProvider
    );

    return { identityRegistry, didRegistry, credentialManager };
  }, [signerOrProvider]);
}
