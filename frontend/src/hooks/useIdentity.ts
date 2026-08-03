import { useState, useEffect, useCallback } from 'react';
import { useEthersSigner, useEthersProvider } from '../lib/ethers';
import { IdentityService } from '../services/identityService';
import { useWatchContractEvent } from 'wagmi';
import { IdentityRegistryABI } from '../config/abis';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';

export function useIdentity(address: string | undefined) {
  const { provider } = useEthersSigner() || {};
  const readProvider = useEthersProvider();
  
  const [status, setStatus] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  const fetchStatus = useCallback(async () => {
    if (readProvider && address && address !== '0x0000000000000000000000000000000000000000') {
      const service = new IdentityService(readProvider);
      try {
        const newStatus = await service.getIdentityStatus(address);
        setStatus(Number(newStatus));
      } catch (err) {
        console.warn("Failed to fetch identity status:", err);
        setStatus(0);
      }
    }
  }, [readProvider, address]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Listen for real-time events to auto-refresh UI
  useWatchContractEvent({
    address: DEPLOYED_ADDRESSES.identityRegistry as `0x${string}`,
    abi: IdentityRegistryABI,
    eventName: 'IdentityRegistered',
    syncConnectedChain: true,
    onLogs(logs) {
      const relevantLog = logs.find((l: any) => l.args.owner?.toLowerCase() === address?.toLowerCase());
      if (relevantLog) {
        fetchStatus();
      }
    },
  });

  const register = async () => {
    if (!provider) throw new Error("Wallet not connected");
    const service = new IdentityService(provider);
    return service.registerIdentity();
  };

  return { status, loading, register, refresh: fetchStatus };
}
