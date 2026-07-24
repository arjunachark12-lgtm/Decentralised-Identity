import { useState } from "react";
import {
  FaIdCard,
  FaCheckCircle,
  FaFileSignature,
  FaPlusCircle,
  FaUniversity,
  FaSpinner,
} from "react-icons/fa";

import WalletCard from "../components/WalletCard";
import "./dashboard.css";
import { getContracts, schemaHashFromText, parseDidSubject, normalizeAddress } from "../utils/contracts";
import { uploadCredential } from "../utils/ipfs";

function IssuerDashboard() {
  const [userDid, setUserDid] = useState("");
  const [credentialType, setCredentialType] = useState("Student ID");
  const [credentialCid, setCredentialCid] = useState("");
  const [credentialData, setCredentialData] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [uploadingCredential, setUploadingCredential] = useState(false);
  const [error, setError] = useState("");

  const handleGenerateCredential = async () => {
    if (!userDid || !credentialType) {
      setError("Please enter user DID and select credential type.");
      return;
    }

    if (!credentialData) {
      setError("Please enter credential data (e.g., degree name, university).");
      return;
    }

    try {
      setUploadingCredential(true);
      setError("");

      const subjectAddress = parseDidSubject(userDid);
      if (!subjectAddress) {
        setError("Invalid DID or address format.");
        return;
      }

      // Parse credential data from JSON or simple key=value format
      let parsedData = {};
      try {
        parsedData = JSON.parse(credentialData);
      } catch {
        // Try simple format: key1=value1,key2=value2
        credentialData.split(",").forEach((pair) => {
          const [key, value] = pair.split("=").map((s) => s.trim());
          if (key && value) {
            parsedData[key] = value;
          }
        });
      }

      const credPayload = {
        issuer: "0x8ba1f109551bd432803012645ac136ddd64dba72",
        subject: subjectAddress,
        type: credentialType,
        data: parsedData,
        issuedAt: Math.floor(Date.now() / 1000),
        expiresAt: expiresAt
          ? Math.floor(new Date(expiresAt).getTime() / 1000)
          : undefined,
      };

      const { cid, mocked } = await uploadCredential(credPayload);
      setCredentialCid(cid);

      setStatusMessage(
        `Credential created and uploaded to IPFS!\nCID: ${cid}${
          mocked ? " (Mock - for development)" : ""
        }\n\nNow you can click "Issue Credential" to register it on-chain.`
      );
      alert(
        `Credential created!\nCID: ${cid}${mocked ? " (Mock)" : ""}`
      );
    } catch (err) {
      const errorMsg = err?.message || "Failed to upload credential";
      setError(errorMsg);
      setStatusMessage("");
    } finally {
      setUploadingCredential(false);
    }
  };

  const handleIssue = async () => {
    if (!userDid.trim() || !credentialCid.trim()) {
      setError("Please fill all required fields and generate credential first.");
      alert("Please fill all required fields and generate credential first.");
      return;
    }

    const subjectAddress = parseDidSubject(userDid);
    const normalizedSubject = normalizeAddress(subjectAddress);

    if (!normalizedSubject) {
      setError("Please enter a valid Ethereum address or did:ethr DID.");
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
        `✅ Credential issued successfully.\nTransaction: ${receipt.transactionHash}`
      );
      
      // Reset form
      setCredentialCid("");
      setCredentialData("");
    } catch (error) {
      console.error(error);
      const errorMsg =
        error?.message ||
        "Failed to issue credential. Make sure your wallet has issuer permissions and the subject DID is active.";
      setError(errorMsg);
      setStatusMessage("");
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

        {error && (
          <div
            style={{
              backgroundColor: "#fee",
              color: "#c00",
              padding: "12px",
              borderRadius: "4px",
              marginBottom: "12px",
            }}
          >
            {error}
          </div>
        )}

        <div className="form-group">
          <label>User DID or Address</label>

          <input
            type="text"
            placeholder="did:ethr:0x... or 0x..."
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
            <option>Degree Certificate</option>
            <option>License</option>
          </select>
        </div>

        <div className="form-group">
          <label>Credential Data (JSON or key=value pairs)</label>

          <textarea
            placeholder='{"degree": "B.Sc", "university": "ABC University"} or degree=B.Sc,university=ABC University'
            value={credentialData}
            onChange={(e) => setCredentialData(e.target.value)}
            style={{ minHeight: "80px", fontFamily: "monospace" }}
          />
        </div>

        <div className="form-group">
          <label>Credential CID (auto-generated or paste)</label>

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

        <div style={{ display: "flex", gap: "10px", marginBottom: "15px" }}>
          <button
            className="primary-btn"
            onClick={handleGenerateCredential}
            disabled={uploadingCredential}
            style={{ flex: 1 }}
          >
            {uploadingCredential ? (
              <>
                <FaSpinner className="spin" style={{ marginRight: "8px" }} />
                Generating...
              </>
            ) : (
              "Generate & Upload to IPFS"
            )}
          </button>

          <button
            className="primary-btn"
            onClick={handleIssue}
            disabled={uploadingCredential}
            style={{ flex: 1 }}
          >
            Issue Credential
          </button>
        </div>

        {statusMessage && (
          <p style={{ marginTop: "18px", color: "#1d4ed8", whiteSpace: "pre-wrap" }}>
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