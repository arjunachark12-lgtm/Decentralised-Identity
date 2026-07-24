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
  FaSpinner,
} from "react-icons/fa";

import { connectWallet, getChainId } from "../utils/metamask";
import {
  getContracts,
  identityStatusMap,
  formatDidString,
  getNetworkName,
  EXPECTED_CHAIN_ID,
  isExpectedNetwork,
} from "../utils/contracts";
import { uploadDIDDocument } from "../utils/ipfs";

function DashboardPage() {
  const [walletAddress, setWalletAddress] = useState("");
  const [showWallet, setShowWallet] = useState(false);
  const [identityStatus, setIdentityStatus] = useState("Not Registered");
  const [didActive, setDidActive] = useState(false);
  const [didString, setDidString] = useState("");
  const [canRegister, setCanRegister] = useState(false);
  const [didDocCid, setDidDocCid] = useState("");
  const [didLoading, setDidLoading] = useState(false);
  const [uploadingDID, setUploadingDID] = useState(false);
  const [chainId, setChainId] = useState("");
  const [networkName, setNetworkName] = useState("");
  const [networkWarning, setNetworkWarning] = useState("");
  const [didError, setDidError] = useState("");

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

  useEffect(() => {
    const updateNetworkStatus = async () => {
      if (!window.ethereum) {
        setChainId("");
        setNetworkName("");
        setNetworkWarning("MetaMask is not installed.");
        return;
      }

      try {
        const currentChainId = await getChainId();
        setChainId(currentChainId || "");
        setNetworkName(getNetworkName(currentChainId));

        if (currentChainId && !isExpectedNetwork(currentChainId)) {
          setNetworkWarning(
            `Connected network ${getNetworkName(currentChainId)} (${currentChainId}) does not match the expected network ${getNetworkName(EXPECTED_CHAIN_ID)} (${EXPECTED_CHAIN_ID}).`
          );
        } else {
          setNetworkWarning("");
        }
      } catch (error) {
        console.error("Failed to detect network", error);
        setNetworkName("");
        setNetworkWarning("Unable to detect network from MetaMask.");
      }
    };

    updateNetworkStatus();

    const handleChainChanged = (newChainId) => {
      setChainId(newChainId);
      setNetworkName(getNetworkName(newChainId));
      if (newChainId && !isExpectedNetwork(newChainId)) {
        setNetworkWarning(
          `Connected network ${getNetworkName(newChainId)} (${newChainId}) does not match the expected network ${getNetworkName(EXPECTED_CHAIN_ID)} (${EXPECTED_CHAIN_ID}).`
        );
      } else {
        setNetworkWarning("");
      }
    };

    if (window.ethereum) {
      window.ethereum.on("chainChanged", handleChainChanged);
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener("chainChanged", handleChainChanged);
      }
    };
  }, []);

  useEffect(() => {
    const loadChainStatus = async () => {
      if (!walletAddress) {
        setIdentityStatus("Not Registered");
        setDidActive(false);
        setDidString("");
        setCanRegister(false);
        return;
      }

      if (networkWarning) {
        setIdentityStatus("Wrong Network");
        setDidActive(false);
        setCanRegister(false);
        return;
      }

      try {
        const { identityRegistry, didRegistry } = await getContracts(false);
        const walletDidString = await didRegistry.toDIDString(walletAddress);
        setDidString(walletDidString);

        const canRegisterWallet = await identityRegistry.canRegister(walletAddress);
        setCanRegister(canRegisterWallet);

        if (canRegisterWallet) {
          setIdentityStatus("Not Registered");
          setDidActive(false);
          return;
        }

        const statusIndex = await identityRegistry.getIdentityStatus(walletAddress);
        setIdentityStatus(identityStatusMap[Number(statusIndex)] || "Unknown");

        const active = await didRegistry.isDIDActive(walletAddress);
        setDidActive(active);
      } catch (error) {
        console.error("Blockchain status load failed", error);
        setIdentityStatus("Unavailable");
        setDidActive(false);
      }
    };

    loadChainStatus();
  }, [walletAddress, networkWarning]);

  // Connect MetaMask
  const handleConnectWallet = async () => {
    const account = await connectWallet();

    if (account) {
      setWalletAddress(account);
      localStorage.setItem("walletAddress", account);
      const currentChainId = await getChainId();
      setChainId(currentChainId || "");
      setNetworkName(getNetworkName(currentChainId));
      if (currentChainId && !isExpectedNetwork(currentChainId)) {
        setNetworkWarning(
          `Connected network ${getNetworkName(currentChainId)} (${currentChainId}) does not match the expected network ${getNetworkName(EXPECTED_CHAIN_ID)} (${EXPECTED_CHAIN_ID}).`
        );
      } else {
        setNetworkWarning("");
      }
      setDidString(formatDidString(account));
      alert("Wallet Connected Successfully!");
    }
  };

  const handleGenerateDIDDocument = async () => {
    if (!walletAddress) {
      setDidError("Connect MetaMask before generating a DID document.");
      return;
    }

    try {
      setUploadingDID(true);
      setDidError("");

      const didData = {
        subject: walletAddress,
        publicKeyHex: "0x(set-your-public-key-hex)",
        serviceEndpoint: window.location.origin,
      };

      const { cid, mocked } = await uploadDIDDocument(didData);
      setDidDocCid(cid);

      alert(
        `DID document created and uploaded to IPFS!\nCID: ${cid}${
          mocked ? "\n(Mock - for development)" : ""
        }\n\nNow you can click "Create on-chain DID" to register it.`
      );
    } catch (error) {
      const errorMsg = error?.message || "Failed to upload DID document";
      setDidError(errorMsg);
      alert(`Error: ${errorMsg}`);
    } finally {
      setUploadingDID(false);
    }
  };

  const handleCreateDID = async () => {
    if (!walletAddress) {
      alert("Connect MetaMask before creating a DID.");
      return;
    }

    if (!didDocCid.trim()) {
      alert("Please generate and upload a DID Document first or enter its IPFS CID.");
      return;
    }

    try {
      setDidLoading(true);
      const { didRegistry } = await getContracts(true);
      const tx = await didRegistry.createDID(didDocCid);
      await tx.wait();

      alert("DID created on-chain successfully.");
      setDidDocCid("");

      const walletDidString = await didRegistry.toDIDString(walletAddress);
      setDidString(walletDidString);
      const active = await didRegistry.isDIDActive(walletAddress);
      setDidActive(active);
    } catch (error) {
      console.error(error);
      alert(
        error?.message ||
          "Failed to create DID. Please make sure your wallet identity is active and DID has not been created already."
      );
    } finally {
      setDidLoading(false);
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
            value={didString || "Not Created"}
          />

          <InfoCard
            title="Network"
            value={networkName ? `${networkName} (${chainId})` : "Not connected"}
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
                    ? `${walletAddress.substring(0, 6)}...${walletAddress.substring(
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

          <InfoCard title="Identity Status" value={identityStatus} />
          <InfoCard title="DID Active" value={didActive ? "Yes" : "No"} />
        </div>

        {networkWarning && (
          <div className="notification warning" style={{ marginBottom: "20px" }}>
            {networkWarning}
          </div>
        )}

        {walletAddress && !didActive && identityStatus === "Active" && (
          <div className="section-card">
            <h2>Create your on-chain DID</h2>
            <p>
              If your wallet identity is registered and active, you can create a
              DID by submitting the IPFS CID for your DID document.
            </p>

            {didError && (
              <div
                style={{
                  backgroundColor: "#fee",
                  color: "#c00",
                  padding: "12px",
                  borderRadius: "4px",
                  marginBottom: "12px",
                }}
              >
                {didError}
              </div>
            )}

            <div className="form-group">
              <label>DID Document IPFS CID</label>
              <input
                type="text"
                placeholder="Qm... or bafy... (auto-generate or enter manually)"
                value={didDocCid}
                onChange={(e) => setDidDocCid(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", gap: "10px", marginBottom: "15px" }}>
              <button
                className="primary-btn"
                onClick={handleGenerateDIDDocument}
                disabled={uploadingDID || didLoading}
                style={{ flex: 1 }}
              >
                {uploadingDID ? (
                  <>
                    <FaSpinner className="spin" style={{ marginRight: "8px" }} />
                    Generating...
                  </>
                ) : (
                  "Generate DID Document"
                )}
              </button>

              <button
                className="primary-btn"
                onClick={handleCreateDID}
                disabled={didLoading || uploadingDID}
                style={{ flex: 1 }}
              >
                {didLoading ? "Creating DID..." : "Create on-chain DID"}
              </button>
            </div>
          </div>
        )}

        <div className="section-card">
          <div className="section-title">
            <h2>Your identity and DID</h2>
          </div>

          <div className="profile-grid">
            <div className="profile-box">
              <h4>Wallet</h4>
              <p>{walletAddress || "Not connected"}</p>
            </div>

            <div className="profile-box">
              <h4>Current DID</h4>
              <p>{didString || "Not created"}</p>
            </div>

            <div className="profile-box">
              <h4>Identity Status</h4>
              <p>{identityStatus}</p>
            </div>

            <div className="profile-box">
              <h4>DID Active</h4>
              <p>{didActive ? "Yes" : "No"}</p>
            </div>
          </div>
        </div>

        {/* Credentials */}
        <CredentialsTable />
      </div>
    </div>
  );
}

export default DashboardPage;