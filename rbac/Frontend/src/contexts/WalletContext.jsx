import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import {
  connectWallet,
  getRBACManagerContract,
  decodeRoleName,
  getRoleBytes32,
} from "../utils/metamask";

const WalletContext = createContext();

export const useWallet = () => {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within WalletProvider");
  return ctx;
};

export const WalletProvider = ({ children }) => {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [userRoles, setUserRoles] = useState([]);
  const [userRole, setUserRole] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const CONTRACT_ADDRESSES = {
    rbacManager:
      import.meta.env.VITE_RBAC_MANAGER_ADDRESS ||
      "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  };

  // Role priority for determining primary role
  const ROLE_PRIORITY = [
    { key: ethers.keccak256(ethers.toUtf8Bytes("DEFAULT_ADMIN_ROLE")), name: "admin" },
    { key: ethers.keccak256(ethers.toUtf8Bytes("ISSUER_ROLE")), name: "issuer" },
    { key: ethers.keccak256(ethers.toUtf8Bytes("VERIFIER_ROLE")), name: "verifier" },
  ];

  const fetchUserRoles = useCallback(async (prov, addr) => {
    try {
      const contract = getRBACManagerContract(prov, CONTRACT_ADDRESSES.rbacManager);

      // Get all role identifiers
      const roleIds = await contract.getAccountRoles(addr);
      const roleNames = roleIds.map(decodeRoleName);
      setUserRoles(roleNames);

      // Determine primary role by priority
      let primary = null;
      for (const { key, name } of ROLE_PRIORITY) {
        const has = await contract.hasRole(key, addr);
        if (has) { primary = name; break; }
      }

      // Check admin status
      const adminRole = await contract.DEFAULT_ADMIN_ROLE();
      const adminStatus = await contract.hasRole(adminRole, addr);
      setIsAdmin(adminStatus);

      setUserRole(primary || (roleNames.length > 0 ? "user" : null));
    } catch (err) {
      console.error("Error fetching roles:", err);
      setUserRoles([]);
      setUserRole(null);
      setIsAdmin(false);
    }
  }, []);

  const connect = useCallback(async () => {
    setIsConnecting(true);
    setError(null);
    try {
      const addr = await connectWallet();
      if (!addr) throw new Error("Failed to connect wallet");

      const bp = new ethers.BrowserProvider(window.ethereum);
      const ws = await bp.getSigner();
      const net = await bp.getNetwork();

      setAccount(addr);
      setProvider(bp);
      setSigner(ws);
      setChainId(Number(net.chainId));

      await fetchUserRoles(bp, addr);

      localStorage.setItem("walletConnected", "true");
      localStorage.setItem("walletAddress", addr);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsConnecting(false);
    }
  }, [fetchUserRoles]);

  const disconnect = useCallback(() => {
    setAccount(null);
    setProvider(null);
    setSigner(null);
    setChainId(null);
    setUserRoles([]);
    setUserRole(null);
    setIsAdmin(false);
    localStorage.removeItem("walletConnected");
    localStorage.removeItem("walletAddress");
  }, []);

  const grantRole = useCallback(
    async (roleName, targetAddress) => {
      if (!signer) throw new Error("Wallet not connected");
      const contract = getRBACManagerContract(signer, CONTRACT_ADDRESSES.rbacManager);
      const roleBytes = await getRoleBytes32(contract, roleName);
      const tx = await contract.grantRole(roleBytes, targetAddress);
      await tx.wait();
      // Refresh roles for the target if it's the current user
      if (targetAddress.toLowerCase() === account?.toLowerCase()) {
        await fetchUserRoles(provider, account);
      }
      return true;
    },
    [signer, account, provider, fetchUserRoles]
  );

  const revokeRole = useCallback(
    async (roleName, targetAddress) => {
      if (!signer) throw new Error("Wallet not connected");
      const contract = getRBACManagerContract(signer, CONTRACT_ADDRESSES.rbacManager);
      const roleBytes = await getRoleBytes32(contract, roleName);
      const tx = await contract.revokeRole(roleBytes, targetAddress);
      await tx.wait();
      if (targetAddress.toLowerCase() === account?.toLowerCase()) {
        await fetchUserRoles(provider, account);
      }
      return true;
    },
    [signer, account, provider, fetchUserRoles]
  );

  // Auto-connect on mount
  useEffect(() => {
    const wasConnected = localStorage.getItem("walletConnected");
    if (wasConnected && window.ethereum) {
      connect();
    }
  }, [connect]);

  // Listen for account/chain changes
  useEffect(() => {
    if (!window.ethereum) return;
    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        disconnect();
      } else if (accounts[0] !== account) {
        setAccount(accounts[0]);
        localStorage.setItem("walletAddress", accounts[0]);
        // Re-fetch roles for new account
        if (provider) fetchUserRoles(provider, accounts[0]);
      }
    };
    const handleChainChanged = () => window.location.reload();

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);
    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, [account, provider, disconnect, fetchUserRoles]);

  return (
    <WalletContext.Provider
      value={{
        account,
        provider,
        signer,
        chainId,
        isConnecting,
        error,
        connect,
        disconnect,
        userRoles,
        userRole,
        isAdmin,
        grantRole,
        revokeRole,
        CONTRACT_ADDRESSES,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};