import { useState, useEffect } from "react";
import profilePic from "../assets/profile.jpg";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import InfoCard from "../components/InfoCard";
import CredentialsTable from "../components/Verified Cre Dash";
import { FaEye, FaEyeSlash, FaCopy } from "react-icons/fa";
import { connectWallet, getIdentity, getAccountRoles, getCredentialsBySubject } from "../utils/blockchain";

function DashboardPage() {
  const [walletAddress, setWalletAddress] = useState("");
  const [showWallet, setShowWallet] = useState(false);
  const [identity, setIdentity] = useState(null);
  const [roles, setRoles] = useState([]);
  const [credentials, setCredentials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        // Get wallet
        let addr = localStorage.getItem("walletAddress");
        if (!addr && window.ethereum) {
          const accounts = await window.ethereum.request({ method: "eth_accounts" });
          if (accounts.length > 0) addr = accounts[0];
        }
        if (!addr) {
          setLoading(false);
          return;
        }
        setWalletAddress(addr);

        // Get user profile from localStorage
        const userData = localStorage.getItem("user");
        if (userData) {
          const parsed = JSON.parse(userData);
          setUserName(parsed.fullName || "User");
          setUserEmail(parsed.email || "");
        }

        // Get on-chain identity
        try {
          const id = await getIdentity(addr);
          setIdentity(id);
        } catch (e) {
          console.log("No on-chain identity found");
        }

        // Get on-chain roles
        try {
          const userRoles = await getAccountRoles(addr);
          setRoles(userRoles);
        } catch (e) {
          console.log("Could not fetch roles");
        }

        // Get on-chain credentials
        try {
          const creds = await getCredentialsBySubject(addr);
          setCredentials(creds);
        } catch (e) {
          console.log("Could not fetch credentials");
        }
      } catch (err) {
        console.error("Dashboard load error:", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const handleConnectWallet = async () => {
    const account = await connectWallet();
    if (account) {
      setWalletAddress(account);
      localStorage.setItem("walletAddress", account);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-layout">
        <Sidebar />
        <div className="dashboard-content">
          <Topbar />
          <div style={{ textAlign: "center", padding: "40px", color: "#888" }}>
            Loading your identity data...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="dashboard-content">
        <Topbar />

        <div className="cards-row">
          {/* Profile Card */}
          <div className="profile-card">
            <img src={profilePic} alt="Profile" className="avatar" />
            <h3>{userName}</h3>
            <p>{userEmail || "No email set"}</p>
            <span className="verified-badge">
              {identity?.status === "Active" ? "Verified" : "Unverified"}
            </span>
          </div>

          {/* DID */}
          <InfoCard
            title="DID"
            value={walletAddress ? `did:ethr:${walletAddress.slice(0, 8)}...` : "Not connected"}
          />

          {/* Wallet */}
          <div className="info-card">
            <h4>Wallet Address</h4>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginTop: "10px" }}>
              <p style={{ margin: 0, flex: 1 }}>
                {walletAddress
                  ? showWallet
                    ? `${walletAddress.substring(0, 6)}...${walletAddress.substring(walletAddress.length - 4)}`
                    : "********************"
                  : "Wallet Not Connected"}
              </p>
              {walletAddress && (
                <>
                  <button className="icon-btn" onClick={() => setShowWallet(!showWallet)}>
                    {showWallet ? <FaEyeSlash /> : <FaEye />}
                  </button>
                  <button className="icon-btn" onClick={() => { navigator.clipboard.writeText(walletAddress); alert("Wallet Address Copied!"); }}>
                    <FaCopy />
                  </button>
                </>
              )}
            </div>
            {!walletAddress && (
              <button className="primary-btn" style={{ marginTop: "15px" }} onClick={handleConnectWallet}>
                Connect MetaMask
              </button>
            )}
          </div>

          {/* Verification Status */}
          <InfoCard
            title="Verification Status"
            value={identity?.status === "Active" ? "Verified" : "Pending"}
          />

          {/* Member Since */}
          <InfoCard
            title="Member Since"
            value={identity?.createdAt || "Not registered"}
          />
        </div>

        {/* Roles */}
        {roles.length > 0 && (
          <div style={{ marginTop: "20px", padding: "16px", background: "rgba(255,255,255,0.05)", borderRadius: "12px" }}>
            <h4 style={{ marginBottom: "10px", color: "#c0c0ff" }}>On-Chain Roles</h4>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {roles.map((role, i) => (
                <span key={i} style={{
                  background: "rgba(108,99,255,0.2)",
                  border: "1px solid rgba(108,99,255,0.3)",
                  padding: "6px 14px",
                  borderRadius: "20px",
                  fontSize: "0.85rem",
                  color: "#b0b0ff",
                }}>
                  {role}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Credentials */}
        <CredentialsTable credentials={credentials} />
      </div>
    </div>
  );
}

export default DashboardPage;