/**
 * useWallet.js
 * Handles MetaMask connection and account state.
 * Usage:  const { account, signer, provider, connect, disconnect } = useWallet();
 */
import { useState, useEffect, useCallback } from "react";
import { BrowserProvider } from "ethers";

export function useWallet() {
  const [account, setAccount]   = useState(null);   // "0x..."
  const [signer, setSigner]     = useState(null);   // ethers Signer
  const [provider, setProvider] = useState(null);   // ethers BrowserProvider
  const [chainId, setChainId]   = useState(null);
  const [error, setError]       = useState(null);

  // Re-bind when MetaMask fires accountsChanged / chainChanged
  useEffect(() => {
    if (!window.ethereum) return;

    const onAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        setAccount(null); setSigner(null); setProvider(null);
      } else {
        setAccount(accounts[0]);
        const prov = new BrowserProvider(window.ethereum);
        setProvider(prov);
        prov.getSigner().then(setSigner);
      }
    };

    const onChainChanged = () => window.location.reload();

    window.ethereum.on("accountsChanged", onAccountsChanged);
    window.ethereum.on("chainChanged", onChainChanged);

    // Auto-reconnect if already authorized
    window.ethereum
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        if (accounts.length > 0) onAccountsChanged(accounts);
      })
      .catch(() => {});

    return () => {
      window.ethereum.removeListener("accountsChanged", onAccountsChanged);
      window.ethereum.removeListener("chainChanged", onChainChanged);
    };
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    if (!window.ethereum) {
      setError("MetaMask is not installed. Please install it from metamask.io.");
      return;
    }
    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      const prov   = new BrowserProvider(window.ethereum);
      const net    = await prov.getNetwork();
      const sign   = await prov.getSigner();

      setProvider(prov);
      setSigner(sign);
      setAccount(accounts[0]);
      setChainId(Number(net.chainId));
    } catch (err) {
      setError(err.message ?? "Failed to connect MetaMask.");
    }
  }, []);

  const disconnect = useCallback(() => {
    setAccount(null);
    setSigner(null);
    setProvider(null);
    setChainId(null);
  }, []);

  return { account, signer, provider, chainId, error, connect, disconnect };
}
