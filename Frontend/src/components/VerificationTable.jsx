import { useState, useEffect } from "react";
import { FaUniversity, FaClock, FaCheckCircle, FaTimesCircle, FaSpinner } from "react-icons/fa";
import { getUserReceivedRequests, updateUserReceivedRequests } from "../utils/verificationRequests";

function VerificationTable() {
  const [requests, setRequests] = useState([]);
  const [approving, setApproving] = useState(null);

  useEffect(() => {
    const loadRequests = () => {
      const received = getUserReceivedRequests();
      setRequests(received);
    };
    loadRequests();
  }, []);

  useEffect(() => {
    if (requests.length > 0) {
      updateUserReceivedRequests(requests);
    }
  }, [requests]);

  const handleApprove = async (id) => {
    try {
      setApproving(id);
      const updated = requests.map((req) =>
        req.id === id ? { ...req, status: "Approved" } : req
      );
      setRequests(updated);
      const credType = requests.find(r => r.id === id)?.credentialType;
      alert(`✅ Verification request approved!\nCredential: ${credType}\n\nVerifier can now verify your documents.`);
    } catch (error) {
      alert(`Error approving request: ${error.message}`);
    } finally {
      setApproving(null);
    }
  };

  const handleReject = (id) => {
    const reason = prompt(
      "Enter reason for rejection (optional):"
    );

    if (reason !== null) {
      try {
        const updated = requests.map((req) =>
          req.id === id
            ? {
                ...req,
                status: "Rejected",
                rejectReason: reason || "No reason provided",
              }
            : req
        );
        setRequests(updated);
        alert(`❌ Verification request rejected.\nReason: ${reason || "No reason provided"}`);
      } catch (error) {
        alert(`Error rejecting request: ${error.message}`);
      }
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case "High":
        return "#ef4444";
      case "Normal":
        return "#f59e0b";
      case "Low":
        return "#10b981";
      default:
        return "#6b7280";
    }
  };

  const pendingCount = requests.filter(r => r.status === "Pending").length;
  const approvedCount = requests.filter(r => r.status === "Approved").length;
  const rejectedCount = requests.filter(r => r.status === "Rejected").length;

  return (
    <div className="verification-container">
      <div style={{ marginBottom: "25px" }}>
        <h3>Verification Requests</h3>
        <p>Review and manage verification requests from verifiers</p>

        {/* Statistics */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "15px",
            marginTop: "15px",
          }}
        >
          <div
            style={{
              background: "#fef3c7",
              padding: "12px",
              borderRadius: "8px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "20px", fontWeight: "bold", color: "#d97706" }}>
              {pendingCount}
            </div>
            <div style={{ fontSize: "12px", color: "#92400e" }}>Pending</div>
          </div>

          <div
            style={{
              background: "#dcfce7",
              padding: "12px",
              borderRadius: "8px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "20px", fontWeight: "bold", color: "#15803d" }}>
              {approvedCount}
            </div>
            <div style={{ fontSize: "12px", color: "#166534" }}>Approved</div>
          </div>

          <div
            style={{
              background: "#fee2e2",
              padding: "12px",
              borderRadius: "8px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "20px", fontWeight: "bold", color: "#dc2626" }}>
              {rejectedCount}
            </div>
            <div style={{ fontSize: "12px", color: "#991b1b" }}>Rejected</div>
          </div>
        </div>
      </div>

      <table className="verification-table">
        <thead>
          <tr>
            <th>Verifier Organization</th>
            <th>Credential Requested</th>
            <th>User DID</th>
            <th>Requested On</th>
            <th>Priority</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {requests.length === 0 ? (
            <tr>
              <td colSpan="7" style={{ textAlign: "center", padding: "20px", color: "#999" }}>
                No verification requests at the moment
              </td>
            </tr>
          ) : (
            requests.map((item) => (
              <tr key={item.id} style={{ opacity: item.status === "Pending" ? 1 : 0.7 }}>
                <td>
                  <div className="org-cell">
                    <FaUniversity />
                    <div>
                      <strong>{item.verifierName}</strong>
                      <br />
                      <small>{item.verifierEmail}</small>
                      <br />
                      <small style={{ color: "#999", fontSize: "10px" }}>
                        {item.verifierDid.slice(0, 20)}...
                      </small>
                    </div>
                  </div>
                </td>

                <td>
                  <div>
                    <strong>{item.credentialType}</strong>
                    <br />
                    <small>{item.requestedData}</small>
                    <br />
                    <small style={{ color: "#666" }}>
                      Reason: {item.reason}
                    </small>
                  </div>
                </td>

                <td>
                  <small style={{ fontFamily: "monospace", fontSize: "11px" }}>
                    {item.userDid.slice(0, 18)}...
                    <br />
                    <span style={{ color: "#999" }}>{item.userName}</span>
                  </small>
                </td>

                <td style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                  <div>{item.date}</div>
                  <div style={{ color: "#666" }}>{item.time}</div>
                </td>

                <td>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "4px 8px",
                      borderRadius: "4px",
                      backgroundColor: getPriorityColor(item.priority) + "20",
                      color: getPriorityColor(item.priority),
                      fontSize: "12px",
                      fontWeight: "600",
                    }}
                  >
                    {item.priority}
                  </span>
                </td>

                <td>
                  <span
                    className={
                      item.status === "Approved"
                        ? "verified"
                        : item.status === "Rejected"
                        ? "rejected"
                        : "pending"
                    }
                  >
                    {item.status === "Pending" && (
                      <>
                        <FaClock style={{ marginRight: "4px" }} />
                      </>
                    )}
                    {item.status === "Approved" && (
                      <>
                        <FaCheckCircle style={{ marginRight: "4px" }} />
                      </>
                    )}
                    {item.status === "Rejected" && (
                      <>
                        <FaTimesCircle style={{ marginRight: "4px" }} />
                      </>
                    )}
                    {item.status}
                  </span>
                </td>

                <td>
                  {item.status === "Pending" ? (
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        className="approve-btn"
                        onClick={() => handleApprove(item.id)}
                        disabled={approving === item.id}
                        title="Approve this verification request"
                      >
                        {approving === item.id ? (
                          <>
                            <FaSpinner className="spin" style={{ marginRight: "4px" }} />
                            Approving...
                          </>
                        ) : (
                          "Approve"
                        )}
                      </button>

                      <button
                        className="reject-btn"
                        onClick={() => handleReject(item.id)}
                        disabled={approving === item.id}
                        title="Reject this verification request"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <div style={{ fontSize: "12px", color: "#666" }}>
                      <strong>{item.status}</strong>
                      {item.rejectReason && (
                        <>
                          <br />
                          <small>Reason: {item.rejectReason}</small>
                        </>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div style={{ marginTop: "15px", fontSize: "13px", color: "#666" }}>
        Total Requests: {requests.length} | Pending: {pendingCount} | Approved: {approvedCount} | Rejected: {rejectedCount}
      </div>

      <div
        style={{
          marginTop: "20px",
          padding: "15px",
          background: "#f0f9ff",
          border: "1px solid #cffafe",
          borderRadius: "8px",
          fontSize: "13px",
          color: "#0c4a6e",
        }}
      >
        <strong>💡 How it works:</strong>
        <ul style={{ margin: "8px 0 0 20px" }}>
          <li>Organizations send verification requests for your credentials</li>
          <li>Review what documents they need and why</li>
          <li>You can <strong>Approve</strong> or <strong>Reject</strong> each request</li>
          <li>⭐ <strong>Only after you APPROVE</strong>, the verifier can access and verify your documents</li>
          <li>If <strong>Rejected</strong>, verifier has no access to your credentials</li>
          <li>Your decision is recorded on-chain for audit trail</li>
        </ul>
      </div>
    </div>
  );
}

export default VerificationTable;