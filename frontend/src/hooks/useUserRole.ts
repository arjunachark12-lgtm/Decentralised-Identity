import { useReadContracts } from 'wagmi';
import { IdentityRegistryABI, CredentialManagerABI } from '@/config/abis';
import { DEPLOYED_ADDRESSES } from '@/config/deployedAddresses';
import { ethers } from 'ethers';

export type UserRole = 'admin' | 'issuer' | 'verifier' | 'user' | 'guest';

export function useUserRole(address: `0x${string}` | undefined) {
  const ISSUER_ROLE = ethers.id("ISSUER_ROLE");
  const DEFAULT_ADMIN_ROLE = ethers.ZeroHash;

  const { data, isError, isLoading } = useReadContracts({
    contracts: [
      {
        address: DEPLOYED_ADDRESSES.identityRegistry as `0x${string}`,
        abi: IdentityRegistryABI,
        functionName: 'getIdentityStatus',
        args: [address || '0x0000000000000000000000000000000000000000'],
      },
      {
        address: DEPLOYED_ADDRESSES.credentialManager as `0x${string}`,
        abi: CredentialManagerABI,
        functionName: 'hasRole',
        args: [ISSUER_ROLE, address || '0x0000000000000000000000000000000000000000'],
      },
      {
        address: DEPLOYED_ADDRESSES.credentialManager as `0x${string}`,
        abi: CredentialManagerABI,
        functionName: 'hasRole',
        args: [DEFAULT_ADMIN_ROLE, address || '0x0000000000000000000000000000000000000000'],
      }
    ],
    query: {
      enabled: !!address,
    }
  });

  if (!address) {
    return {
      roles: { isUser: false, isIssuer: false, isAdmin: false, isVerifier: false },
      primaryRole: 'guest' as UserRole,
      isLoading: false,
      isError: false,
    };
  }

  const identityStatus = data?.[0]?.result as number | undefined;
  const isUser = identityStatus !== undefined && identityStatus > 0;
  const isIssuer = data?.[1]?.result as boolean | undefined || false;
  const isAdmin = data?.[2]?.result as boolean | undefined || false;
  const isVerifier = false; // Placeholder for Phase 6 TrustedVerifierRegistry

  // Determine highest priority role for automatic redirection
  let primaryRole: UserRole = 'guest';
  if (isAdmin) primaryRole = 'admin';
  else if (isIssuer) primaryRole = 'issuer';
  else if (isVerifier) primaryRole = 'verifier';
  else if (isUser) primaryRole = 'user';

  return {
    roles: { isUser, isIssuer, isAdmin, isVerifier },
    primaryRole,
    isLoading,
    isError,
  };
}
