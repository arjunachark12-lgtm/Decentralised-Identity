import { useState, useCallback, useEffect } from 'react';
import { useEthersProvider } from '../lib/ethers';
import { CredentialService } from '../services/credentialService';
import { useWatchContractEvent } from 'wagmi';
import { CredentialManagerABI } from '../config/abis';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';

export interface CredentialDetails {
  credentialId: string;
  schemaHash: string;
  issuer: string;
  issueDate: number;
  expirationDate: number;
  credentialHash: string;
  credentialCid: string;
  revoked: boolean;
}

export function useCredentials(address: string | undefined) {
  const provider = useEthersProvider();
  const [credentials, setCredentials] = useState<CredentialDetails[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchCredentials = useCallback(async () => {
    if (!provider || !address || address === '0x0000000000000000000000000000000000000000') return;
    setLoading(true);
    try {
      const service = new CredentialService(provider);
      // Fetch credential IDs
      const ids = await service.getCredentialsBySubject(address, 0, 50);
      
      const loaded: CredentialDetails[] = [];
      for (const id of ids) {
        const details = await service.getCredential(id);
        loaded.push({
          credentialId: id,
          schemaHash: details.schemaHash.toString(),
          issuer: details.issuer,
          issueDate: Number(details.issuedAt),
          expirationDate: Number(details.expiresAt),
          credentialHash: details.credentialHash.toString(),
          credentialCid: "(hash stored on-chain)", // Contract only stores keccak256(cid)
          revoked: Number(details.status) === 1,
        });
      }
      setCredentials(loaded);
    } catch (err) {
      console.error("Failed to load credentials:", err);
      setCredentials([]);
    } finally {
      setLoading(false);
    }
  }, [provider, address]);

  useEffect(() => {
    fetchCredentials();
  }, [fetchCredentials]);

  // Listen to CredentialIssued and CredentialRevoked events to auto-refresh
  useWatchContractEvent({
    address: DEPLOYED_ADDRESSES.credentialManager as `0x${string}`,
    abi: CredentialManagerABI,
    eventName: 'CredentialIssued',
    syncConnectedChain: true,
    onLogs(logs) {
      const relevantLog = logs.find((l: any) => l.args.subject?.toLowerCase() === address?.toLowerCase());
      if (relevantLog) fetchCredentials();
    },
  });

  useWatchContractEvent({
    address: DEPLOYED_ADDRESSES.credentialManager as `0x${string}`,
    abi: CredentialManagerABI,
    eventName: 'CredentialRevoked',
    syncConnectedChain: true,
    onLogs() {
      // Just refresh if any credential revoked, could filter by ID for optimization
      fetchCredentials();
    },
  });

  return { credentials, loading, refresh: fetchCredentials };
}
