import { createContext, useContext, useState, useEffect } from "react";
import { ethers } from "ethers";
import { connectWallet, getRBACManagerContract, decodeRoleName } from "../utils/metamask";

const WalletContext = createContext();

export const useWallet = () => {
  const context = useContext(WalletContext);
  if (!context) throw new Error("useWallet must be used within WalletProvider");
  return context;
};

export const WalletProvider = ({ children }) => {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [userRoles, setUserRoles] = useState([]);
  const [userRole, setUserRole] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const CONTRACT_ADDRESSES = {
    rbacManager: import.meta.env.VITE_RBAC_MANAGER_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  };

  const ROLE_PRIORITY = {
    [ethers.keccak256(ethers.toUtf8Bytes("DEFAULT_ADMIN_ROLE"))]: "admin",
    [ethers.keccak256(ethers.toUtf8Bytes("ISSUER_ROLE"))]: "issuer",
    [ethers.keccak256(ethers.toUtf8Bytes("VERIFIER_ROLE"))]: "verifier",
  };

  const fetchUserRoles = async (provider, address) => {
    try {
      const contract = getRBACManagerContract(provider, CONTRACT_ADDRESSES.rbacManager);
      const roles = await contract.getAccountRoles(address);
      const roleNames = roles.map(decodeRoleName);
      setUserRoles(roleNames);

      let primaryRole = null;
      for (const [roleBytes32, roleName] of Object.entries(ROLE_PRIORITY)) {
        const hasRole = await contract.hasRole(roleBytes32, address);
        if (hasRole) { primaryRole = roleName; break; }
      }
      const adminRole = await contract.DEFAULT_ADMIN_ROLE();
      const userIsAdmin = await contract.hasRole(adminRole, address);
      setIsAdmin(userIsAdmin);
      setUserRole(primaryRole || (roleNames.length > 0 ? "user" : null));
    } catch (err) {
      console.error("Error fetching roles:", err);
      setUserRoles([]); setUserRole(null); setIsAdmin(false);
    }
  };

  const connect = async () => {
    setIsConnecting(true); setError(null);
    try {
      const address = await connectWallet();
      if (!address) throw new Error("Failed to connect");
      const bp = new ethers.BrowserProvider(window.ethereum);
      const ws = await bp.getSigner();
      setAccount(address); setProvider(bp); setSigner(ws);
      await fetchUserRoles(bp, address);
      localStorage.setItem("walletConnected", "true");
      localStorage.setItem("walletAddress", address);
    } catch (err) {
      setError(err.message);
    } finally { setIsConnecting(false); }
  };

  const disconnect = () => {
    setAccount(null); setProvider(null); setSigner(null);
    setUserRoles([]); setUserRole(null); setIsAdmin(false);
    localStorage.removeItem("walletConnected");
    localStorage.removeItem("walletAddress");
  };

  const grantRole = async (roleName, targetAddress) => {
    if (!signer) throw new Error("Not connected");
    const contract = getRBACManagerContract(signer, CONTRACT_ADDRESSES.rbacManager);
    const roleBytes32 = await contract[`${roleName}_ROLE`]();
    const tx = await contract.grantRole(roleBytes32, targetAddress);
    await tx.wait();
    return true;
  };

  const revokeRole = async (roleName, targetAddress) => {
    if (!signer) throw new Error("Not connected");
    const contract = getRBACManagerContract(signer, CONTRACT_ADDRESSES.rbacManager);
    const roleBytes32 = await contract[`${roleName}_ROLE`]();
    const tx = await contract.revokeRole(roleBytes32, targetAddress);
    await tx.wait();
    return true;
  };

  useEffect(() => {
    const was = localStorage.getItem("walletConnected");
    if (was && window.ethereum) connect();
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (a) => {
        a.length === 0 ? disconnect() : setAccount(a[0]);
      });
      window.ethereum.on("chainChanged", () => window.location.reload());
    }
  }, []);

  return (
    <WalletContext.Provider value={{
      account, provider, signer, isConnecting, error,
      connect, disconnect, userRoles, userRole, isAdmin,
      grantRole, revokeRole, CONTRACT_ADDRESSES,
    }}>
      {children}
    </WalletContext.Provider>
  );
};