import { useState, useEffect, useCallback } from 'react';
import { useEthersSigner, useEthersProvider } from '../lib/ethers';
import { DIDService, DIDDocument } from '../services/didService';

export function useDID(address: string | undefined) {
  const { provider } = useEthersSigner() || {};
  const readProvider = useEthersProvider();
  
  const [didDoc, setDidDoc] = useState<DIDDocument | null>(null);
  const [didString, setDidString] = useState<string>("");
  const [isActive, setIsActive] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchDID = useCallback(async () => {
    if (readProvider && address && address !== '0x0000000000000000000000000000000000000000') {
      const service = new DIDService(readProvider);
      try {
        const [doc, str, active] = await Promise.all([
          service.resolveDID(address),
          service.getDIDString(address),
          service.isDIDActive(address)
        ]);
        setDidDoc(doc);
        setDidString(str);
        setIsActive(active);
      } catch (err) {
        console.warn("Failed to fetch DID data:", err);
        setDidDoc(null);
        setDidString("");
        setIsActive(false);
      }
    }
  }, [readProvider, address]);

  useEffect(() => {
    void fetchDID();
  }, [fetchDID]);

  const createDID = async () => {
    if (!provider) throw new Error("Wallet not connected");
    const service = new DIDService(provider);
    return service.createDID();
  };

  const deactivateDID = async () => {
    if (!provider) throw new Error("Wallet not connected");
    if (!address) throw new Error("Address unknown");
    const service = new DIDService(provider);
    return service.deactivateDID(address);
  };

  return { didDoc, didString, isActive, loading, createDID, deactivateDID, refresh: fetchDID };
}
