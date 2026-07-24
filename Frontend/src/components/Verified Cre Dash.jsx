import { FaChevronRight, FaIdCard } from "react-icons/fa";

function CredentialsTable({ credentials = [] }) {
  // If no real credentials from blockchain, use a friendly message
  if (credentials.length === 0) {
    return (
      <div className="credentials-card">
        <h3>Credentials</h3>
        <p style={{ textAlign: "center", padding: "20px", color: "#888" }}>
          No credentials issued yet. An issuer needs to issue credentials to your wallet address.
        </p>
      </div>
    );
  }

  return (
    <div className="credentials-card">
      <h3>Credentials ({credentials.length})</h3>
      {credentials.map((cred, index) => (
        <div className="credential-row" key={index}>
          <div className="credential-name">
            <FaIdCard />
            <span>{cred.schemaHash ? `Credential #${cred.schemaHash.slice(0, 8)}...` : `Credential ${index + 1}`}</span>
          </div>
          <span className="status" style={{
            color: cred.status === "Active" ? "#81c784" : cred.status === "Revoked" ? "#ef9a9a" : "#888"
          }}>
            {cred.status === "Active" ? "Active" : cred.status === "Revoked" ? "Revoked" : "Unknown"}
          </span>
          <span className="date">{cred.issuedAt || "N/A"}</span>
          <FaChevronRight className="arrow" />
        </div>
      ))}
    </div>
  );
}

export default CredentialsTable;