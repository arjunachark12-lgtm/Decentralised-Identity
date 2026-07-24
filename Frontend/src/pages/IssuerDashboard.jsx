import { useState } from "react";
import {
  FaIdCard,
  FaCheckCircle,
  FaFileSignature,
  FaPlusCircle,
  FaUniversity,
} from "react-icons/fa";

import WalletCard from "../components/WalletCard";
import "./dashboard.css";
import { getContracts, schemaHashFromText, parseDidSubject, normalizeAddress } from "../utils/contracts";

function IssuerDashboard() {
  const [userDid, setUserDid] = useState("");
  const [credentialType, setCredentialType] = useState("Student ID");
  const [credentialCid, setCredentialCid] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const handleIssue = async () => {
    if (!userDid.trim() || !credentialCid.trim()) {
      alert("Please fill all required fields.");
      return;
    }

    const subjectAddress = parseDidSubject(userDid);
    const normalizedSubject = normalizeAddress(subjectAddress);

    if (!normalizedSubject) {
      alert("Please enter a valid Ethereum address or did:ethr DID.");
      return;
    }

    try {
      setStatusMessage("Issuing credential on-chain...");
      const { credentialManager } = await getContracts(true);
      const schemaHash = schemaHashFromText(credentialType);
      const expiresTimestamp = expiresAt
        ? Math.floor(new Date(expiresAt).getTime() / 1000)
        : 0;

      const tx = await credentialManager.issueCredential(
        normalizedSubject,
        schemaHash,
        credentialCid,
        expiresTimestamp
      );

      const receipt = await tx.wait();
      setStatusMessage(
        `Credential issued successfully. Transaction hash: ${receipt.transactionHash}`
      );
    } catch (error) {
      console.error(error);
      setStatusMessage(
        error?.message ||
          "Failed to issue credential. Make sure your wallet has issuer permissions and the subject DID is active."
      );
    }
  };

  return (
    <div className="dashboard">
      {/* Header */}
      <div className="header">
        <div>
          <h1>Issuer Dashboard</h1>
          <p>
            Issue and manage Verifiable Credentials securely using DID.
          </p>
        </div>

        <div className="role-badge">
          <FaUniversity />
          <span>Issuer</span>
        </div>
      </div>

      {/* Wallet Connection */}
      <WalletCard role="Issuer" />

      {/* Statistics */}
      <div className="stats-grid">
        <div className="stat-card">
          <FaIdCard className="stat-icon blue" />
          <h2>128</h2>
          <p>Total Credentials</p>
        </div>

        <div className="stat-card">
          <FaCheckCircle className="stat-icon green" />
          <h2>121</h2>
          <p>Active Credentials</p>
        </div>

        <div className="stat-card">
          <FaFileSignature className="stat-icon orange" />
          <h2>7</h2>
          <p>Revoked Credentials</p>
        </div>
      </div>

      {/* Issue Credential */}
      <div className="section-card">
        <div className="section-title">
          <FaPlusCircle />
          <h2>Issue New Credential</h2>
        </div>

        <div className="form-group">
          <label>User DID</label>

          <input
            type="text"
            placeholder="did:ethr:0x..."
            value={userDid}
            onChange={(e) => setUserDid(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label>Credential Type</label>

          <select
            value={credentialType}
            onChange={(e) => setCredentialType(e.target.value)}
          >
            <option>Student ID</option>
            <option>Employee ID</option>
            <option>Driving License</option>
            <option>Aadhaar</option>
            <option>Passport</option>
          </select>
        </div>

        <div className="form-group">
          <label>Credential CID</label>

          <input
            type="text"
            placeholder="IPFS CID of the credential"
            value={credentialCid}
            onChange={(e) => setCredentialCid(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label>Expires At</label>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </div>

        <button
          className="primary-btn"
          onClick={handleIssue}
        >
          Issue Credential
        </button>

        {statusMessage && (
          <p style={{ marginTop: "18px", color: "#1d4ed8" }}>
            {statusMessage}
          </p>
        )}
      </div>

      {/* Recent Credentials */}
      <div className="section-card">
        <div className="section-title">
          <FaIdCard />
          <h2>Recently Issued Credentials</h2>
        </div>

        <table>
          <thead>
            <tr>
              <th>VC ID</th>
              <th>User DID</th>
              <th>Credential</th>
              <th>Date</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <td>VC001</td>
              <td>did:ethr:0x8A7F...12BC</td>
              <td>Student ID</td>
              <td>02 Jun 2026</td>
              <td>
                <span className="status issued">
                  Issued
                </span>
              </td>
            </tr>

            <tr>
              <td>VC002</td>
              <td>did:ethr:0x45DE...89FA</td>
              <td>Passport</td>
              <td>04 Jun 2026</td>
              <td>
                <span className="status issued">
                  Issued
                </span>
              </td>
            </tr>

            <tr>
              <td>VC003</td>
              <td>did:ethr:0xAA34...90EF</td>
              <td>Aadhaar</td>
              <td>06 Jun 2026</td>
              <td>
                <span className="status revoked">
                  Revoked
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default IssuerDashboard;