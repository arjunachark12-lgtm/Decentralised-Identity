import { useState, useCallback, useEffect } from 'react';
import { useEthersProvider } from '../lib/ethers';
import { CredentialVerifierABI } from '../config/abis';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';
import { ethers } from 'ethers';
import { useWatchContractEvent } from 'wagmi';
import { withRpcCache } from '../lib/rpcCache';

export function useVerifications(address: string | undefined) {
  const provider = useEthersProvider();
  const [verificationCount, setVerificationCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  const fetchVerifications = useCallback(async () => {
    if (!provider || !address || address === '0x0000000000000000000000000000000000000000') return;
    setLoading(true);
    try {
      const count = await withRpcCache(`verifications_${address}`, async () => {
        const contract = new ethers.Contract(
          DEPLOYED_ADDRESSES.credentialVerifier,
          CredentialVerifierABI,
          provider
        );
        
        const filter = contract.filters.ProofVerified(null, address);
        const latestBlock = await contract.runner!.provider!.getBlockNumber();
        const fromBlock = Math.max(0, latestBlock - 2000);

        const logs = await contract.queryFilter(
          filter,
          fromBlock,
          latestBlock
        );
        return logs.length;
      }, 60000); // 60s cache for historical logs
      
      setVerificationCount(count);
    } catch (err) {
      console.warn("Failed to fetch verifications, using fallback:", err);
      setVerificationCount(0);
    } finally {
      setLoading(false);
    }
  }, [provider, address]);

  useEffect(() => {
    fetchVerifications();
  }, [fetchVerifications]);

  useWatchContractEvent({
    address: DEPLOYED_ADDRESSES.credentialVerifier as `0x${string}`,
    abi: CredentialVerifierABI,
    eventName: 'ProofVerified',
    syncConnectedChain: true,
    onLogs(logs) {
      const relevantLog = logs.find((l: any) => l.args.verifier?.toLowerCase() === address?.toLowerCase());
      if (relevantLog) fetchVerifications();
    },
  });

  return { count: verificationCount, loading, refresh: fetchVerifications };
}
