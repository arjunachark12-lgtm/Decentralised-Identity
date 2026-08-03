import { useState, useEffect } from 'react';
import { useEthersProvider } from '../lib/ethers';
import { CredentialService } from '../services/credentialService';
import { IssuerService } from '../services/issuerService';
import { ethers } from 'ethers';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';
import { TrustedIssuerRegistryABI } from '../config/abis';

export function useAdmin(address: string | undefined) {
  const provider = useEthersProvider();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkAdmin() {
      if (!provider || !address) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }
      
      try {
        const contract = new ethers.Contract(
          DEPLOYED_ADDRESSES.trustedIssuerRegistry,
          TrustedIssuerRegistryABI,
          provider
        );
        
        // DEFAULT_ADMIN_ROLE is 0x0000000000000000000000000000000000000000000000000000000000000000
        const adminRole = ethers.ZeroHash;
        const hasRole = await contract.hasRole(adminRole, address);
        setIsAdmin(hasRole);
      } catch (err) {
        console.error("Failed to check admin role:", err);
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    }
    
    checkAdmin();
  }, [provider, address]);

  return { isAdmin, loading };
}
