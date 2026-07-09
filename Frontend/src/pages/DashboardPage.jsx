import { useState, useEffect } from "react";
import profilePic from "../assets/profile.jpg";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import InfoCard from "../components/InfoCard";
import CredentialsTable from "../components/Verified Cre Dash";
import {
  FaEye,
  FaEyeSlash,
  FaCopy,
} from "react-icons/fa";

import { connectWallet } from "../utils/metamask";

function DashboardPage() {
  const [walletAddress, setWalletAddress] = useState("");
  const [showWallet, setShowWallet] = useState(false);

  // Load wallet if already connected
useEffect(() => {
  const loadWallet = async () => {
    if (window.ethereum) {
      const accounts = await window.ethereum.request({
        method: "eth_accounts",
      });

      if (accounts.length > 0) {
        setWalletAddress(accounts[0]);
        localStorage.setItem("walletAddress", accounts[0]);
      } else {
        setWalletAddress("");
        localStorage.removeItem("walletAddress");
      }
    }
  };

  loadWallet();

  // Listen for account changes
  const handleAccountsChanged = (accounts) => {
    if (accounts.length > 0) {
      setWalletAddress(accounts[0]);
      localStorage.setItem("walletAddress", accounts[0]);
    } else {
      setWalletAddress("");
      localStorage.removeItem("walletAddress");
    }
  };

  if (window.ethereum) {
    window.ethereum.on("accountsChanged", handleAccountsChanged);
  }

  // Cleanup
  return () => {
    if (window.ethereum) {
      window.ethereum.removeListener(
        "accountsChanged",
        handleAccountsChanged
      );
    }
  };
}, []);

  // Connect MetaMask
  const handleConnectWallet = async () => {
    const account = await connectWallet();

    if (account) {
      setWalletAddress(account);
      localStorage.setItem("walletAddress", account);
      alert("Wallet Connected Successfully!");
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="dashboard-content">
        <Topbar />

        <div className="cards-row">
          {/* Profile Card */}
          <div className="profile-card">
            <img
              src={profilePic}
              alt="Profile"
              className="avatar"
            />

            <h3>Rahul Sharma</h3>
            <p>rahul@example.com</p>

            <span className="verified-badge">
              Verified
            </span>
          </div>

          {/* DID */}
          <InfoCard
            title="DID"
            value="did:identity:1001"
          />

          {/* Wallet */}
          <div className="info-card">
            <h4>Wallet Address</h4>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                marginTop: "10px",
              }}
            >
              <p style={{ margin: 0, flex: 1 }}>
                {walletAddress
                  ? showWallet
                    ? `${walletAddress.substring(
                        0,
                        6
                      )}...${walletAddress.substring(
                        walletAddress.length - 4
                      )}`
                    : "********************"
                  : "Wallet Not Connected"}
              </p>

              {walletAddress && (
                <>
                  <button
                    className="icon-btn"
                    onClick={() => setShowWallet(!showWallet)}
                  >
                    {showWallet ? <FaEyeSlash /> : <FaEye />}
                  </button>

                  <button
                    className="icon-btn"
                    onClick={() => {
                      navigator.clipboard.writeText(walletAddress);
                      alert("Wallet Address Copied!");
                    }}
                  >
                    <FaCopy />
                  </button>
                </>
              )}
            </div>

            {!walletAddress && (
              <button
                className="primary-btn"
                style={{ marginTop: "15px" }}
                onClick={handleConnectWallet}
              >
                Connect MetaMask
              </button>
            )}
          </div>

          {/* Verification */}
          <InfoCard
            title="Verification Status"
            value="Verified"
          />

          {/* Member Since */}
          <InfoCard
            title="Member Since"
            value="12 May 2024"
          />
        </div>

        {/* Credentials */}
        <CredentialsTable />
      </div>
    </div>
  );
}

export default DashboardPage;