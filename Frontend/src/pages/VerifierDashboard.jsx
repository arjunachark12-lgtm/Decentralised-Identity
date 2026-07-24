import { useState } from "react";
import {
  FaShieldAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaSearch,
  FaClipboardCheck,
} from "react-icons/fa";

import WalletCard from "../components/WalletCard";
import "./dashboard.css";
import { getContracts, credentialStatusMap } from "../utils/contracts";

function VerifierDashboard() {
  const [credentialId, setCredentialId] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    if (!credentialId.trim()) {
      alert("Please enter a credential ID to verify.");
      return;
    }

    try {
      setLoading(true);
      const { credentialManager } = await getContracts(false);
      const credential = await credentialManager.getCredential(credentialId);
      const isValid = await credentialManager.isCredentialValid(credentialId);

      setResult({
        status: isValid ? "Verified" : "Revoked/Invalid",
        owner: credential.subject,
        issuer: credential.issuer,
        type: credential.schemaHash,
        issuedOn: new Date(Number(credential.issuedAt) * 1000).toLocaleDateString(),
        expires: credential.expiresAt
          ? new Date(Number(credential.expiresAt) * 1000).toLocaleDateString()
          : "Never",
        did: `did:ethr:${credential.subject.toLowerCase()}`,
        valid: isValid,
        contractStatus: credentialStatusMap[Number(credential.status)] || "Unknown",
      });
    } catch (error) {
      console.error(error);
      alert(
        error?.message ||
          "Failed to verify credential. Make sure the ID is a valid bytes32 hash."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard">

      {/* Header */}
      <div className="header">
        <div>
          <h1>Verifier Dashboard</h1>
          <p>
            Verify Verifiable Credentials using Decentralized Identifiers (DID).
          </p>
        </div>

        <div className="role-badge verifier">
          <FaShieldAlt />
          <span>Verifier</span>
        </div>
      </div>

      {/* Wallet Connection */}
      <WalletCard role="Verifier" />

      {/* Statistics */}
      <div className="stats-grid">
        <div className="stat-card">
          <FaCheckCircle className="stat-icon green" />
          <h2>214</h2>
          <p>Verified</p>
        </div>

        <div className="stat-card">
          <FaTimesCircle className="stat-icon red" />
          <h2>8</h2>
          <p>Rejected</p>
        </div>

        <div className="stat-card">
          <FaClock className="stat-icon orange" />
          <h2>22</h2>
          <p>Today's Requests</p>
        </div>
      </div>

      {/* Verify Credential */}
      <div className="section-card">

        <div className="section-title">
          <FaSearch />
          <h2>Verify Credential</h2>
        </div>

        <div className="form-group">
          <label>Credential ID</label>
          <input
            type="text"
            placeholder="Enter credential bytes32 ID"
            value={credentialId}
            onChange={(e) => setCredentialId(e.target.value)}
          />
        </div>

        <button
          className="primary-btn"
          onClick={handleVerify}
          disabled={loading}
        >
          {loading ? "Verifying..." : "Verify Credential"}
        </button>

      </div>

      {/* Verification Result */}
      {result && (
        <div className="section-card">

          <div className="section-title">
            <FaClipboardCheck />
            <h2>Verification Result</h2>
          </div>

          <div className="verification-card">

            <div className="verification-status verified">
              ✅ VERIFIED
            </div>

            <div className="verification-grid">

              <div>
                <h4>Credential Holder</h4>
                <p>{result.owner}</p>
              </div>

              <div>
                <h4>Credential Type</h4>
                <p>{result.type}</p>
              </div>

              <div>
                <h4>Issuer</h4>
                <p>{result.issuer}</p>
              </div>

              <div>
                <h4>Issue Date</h4>
                <p>{result.issuedOn}</p>
              </div>

              <div>
                <h4>Expiry Date</h4>
                <p>{result.expires}</p>
              </div>

              <div>
                <h4>Subject DID</h4>
                <p>{result.did}</p>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* Verification History */}
      <div className="section-card">

        <div className="section-title">
          <FaClock />
          <h2>Recent Verification History</h2>
        </div>

        <table>

          <thead>
            <tr>
              <th>VC ID</th>
              <th>Holder</th>
              <th>Issuer</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>

          <tbody>

            <tr>
              <td>VC-1001</td>
              <td>Rahul Das</td>
              <td>ABC University</td>
              <td>
                <span className="status verified">
                  Verified
                </span>
              </td>
              <td>08 Jun 2026</td>
            </tr>

            <tr>
              <td>VC-1002</td>
              <td>John Smith</td>
              <td>XYZ College</td>
              <td>
                <span className="status rejected">
                  Rejected
                </span>
              </td>
              <td>07 Jun 2026</td>
            </tr>

            <tr>
              <td>VC-1003</td>
              <td>Alice</td>
              <td>Gov Authority</td>
              <td>
                <span className="status verified">
                  Verified
                </span>
              </td>
              <td>05 Jun 2026</td>
            </tr>

          </tbody>

        </table>

      </div>

    </div>
  );
}

export default VerifierDashboard;