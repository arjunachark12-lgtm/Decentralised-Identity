import { useState, useEffect } from "react";
import { FaCheckCircle, FaTimesCircle, FaClock, FaPaperPlane, FaPlus } from "react-icons/fa";
import { getVerifierSentRequests, updateVerifierSentRequests, createVerificationRequest } from "../utils/verificationRequests";

function VerifierRequestsTable() {
  const [requests, setRequests] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    userDid: "",
    credentialType: "",
    requestedData: "",
    reason: "",
  });

  useEffect(() => {
    const loadRequests = () => {
      const sent = getVerifierSentRequests();
      setRequests(sent);
    };
    loadRequests();
  }, []);

  const handleSubmitRequest = (e) => {
    e.preventDefault();
    
    if (!formData.userDid.trim() || !formData.credentialType.trim() || !formData.requestedData.trim()) {
      alert("Please fill in all required fields");
      return;
    }

    // Create new request
    const verifierInfo = {
      did: "did:ethr:0x998A55b0B7c1a7d0C5e4f3G2H1I0J9K8l7M6n5O4",
      name: "XYZ Company",
      email: "verify@xyzcompany.com",
    };

    createVerificationRequest(
      verifierInfo,
      formData.userDid,
      formData.credentialType,
      formData.requestedData,
      formData.reason || "Verification required"
    );

    // Reload requests
    const updated = getVerifierSentRequests();
    setRequests(updated);

    // Reset form
    setFormData({
      userDid: "",
      credentialType: "",
      requestedData: "",
      reason: "",
    });
    setShowForm(false);
    alert("✅ Verification request sent to user!");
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

  const getStatusColor = (status) => {
    switch (status) {
      case "Pending":
        return "#f59e0b";
      case "Approved":
        return "#10b981";
      case "Rejected":
        return "#ef4444";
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
        <h3>Verification Requests Sent</h3>
        <p>Manage verification requests you've sent to users</p>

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

      {/* Send Request Button */}
      <button
        onClick={() => setShowForm(!showForm)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "10px 20px",
          background: "#2563eb",
          color: "white",
          border: "none",
          borderRadius: "6px",
          cursor: "pointer",
          marginBottom: "20px",
          fontSize: "14px",
          fontWeight: "600",
        }}
      >
        <FaPlus /> Send Verification Request
      </button>

      {/* Form for sending request */}
      {showForm && (
        <div
          style={{
            background: "#f9fafb",
            border: "1px solid #e5e7eb",
            borderRadius: "8px",
            padding: "20px",
            marginBottom: "20px",
          }}
        >
          <h4 style={{ marginBottom: "15px" }}>Send New Verification Request</h4>
          <form onSubmit={handleSubmitRequest}>
            <div style={{ marginBottom: "15px" }}>
              <label style={{ display: "block", marginBottom: "5px", fontWeight: "600" }}>
                User DID *
              </label>
              <input
                type="text"
                placeholder="did:ethr:0x..."
                value={formData.userDid}
                onChange={(e) => setFormData({ ...formData, userDid: e.target.value })}
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "6px",
                  fontFamily: "monospace",
                }}
              />
            </div>

            <div style={{ marginBottom: "15px" }}>
              <label style={{ display: "block", marginBottom: "5px", fontWeight: "600" }}>
                Credential Type *
              </label>
              <input
                type="text"
                placeholder="e.g., Student ID, Passport, Degree"
                value={formData.credentialType}
                onChange={(e) => setFormData({ ...formData, credentialType: e.target.value })}
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "6px",
                }}
              />
            </div>

            <div style={{ marginBottom: "15px" }}>
              <label style={{ display: "block", marginBottom: "5px", fontWeight: "600" }}>
                Requested Documents *
              </label>
              <input
                type="text"
                placeholder="e.g., Student ID, Degree Certificate"
                value={formData.requestedData}
                onChange={(e) => setFormData({ ...formData, requestedData: e.target.value })}
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "6px",
                }}
              />
            </div>

            <div style={{ marginBottom: "15px" }}>
              <label style={{ display: "block", marginBottom: "5px", fontWeight: "600" }}>
                Reason for Verification
              </label>
              <textarea
                placeholder="e.g., Employment verification, Background check"
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "6px",
                  minHeight: "80px",
                  resize: "vertical",
                }}
              />
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="submit"
                style={{
                  padding: "10px 20px",
                  background: "#10b981",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: "600",
                }}
              >
                Send Request
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                style={{
                  padding: "10px 20px",
                  background: "#e5e7eb",
                  color: "#333",
                  border: "none",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: "600",
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Requests Table */}
      <table className="verification-table">
        <thead>
          <tr>
            <th>User DID</th>
            <th>Credential Type</th>
            <th>Requested Documents</th>
            <th>Reason</th>
            <th>Sent On</th>
            <th>Status</th>
            <th>User Response</th>
          </tr>
        </thead>

        <tbody>
          {requests.length === 0 ? (
            <tr>
              <td colSpan="7" style={{ textAlign: "center", padding: "20px", color: "#999" }}>
                No verification requests sent yet
              </td>
            </tr>
          ) : (
            requests.map((item) => (
              <tr key={item.id}>
                <td>
                  <small style={{ fontFamily: "monospace", fontSize: "11px" }}>
                    {item.userDid.slice(0, 18)}...
                    <br />
                    <span style={{ color: "#999" }}>{item.userName}</span>
                  </small>
                </td>

                <td>
                  <strong>{item.credentialType}</strong>
                </td>

                <td>
                  <small>{item.requestedData}</small>
                </td>

                <td>
                  <small style={{ color: "#666" }}>
                    {item.reason}
                  </small>
                </td>

                <td style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                  <div>{item.sentDate}</div>
                  <div style={{ color: "#666" }}>{item.sentTime}</div>
                </td>

                <td>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "4px 8px",
                      borderRadius: "4px",
                      backgroundColor: getStatusColor(item.status) + "20",
                      color: getStatusColor(item.status),
                      fontSize: "12px",
                      fontWeight: "600",
                    }}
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
                  {item.status === "Pending" && (
                    <small style={{ color: "#f59e0b" }}>
                      ⏳ Waiting for user approval
                    </small>
                  )}
                  {item.status === "Approved" && (
                    <small style={{ color: "#10b981" }}>
                      ✅ User approved - You can verify
                    </small>
                  )}
                  {item.status === "Rejected" && (
                    <div>
                      <small style={{ color: "#ef4444" }}>
                        ❌ User rejected
                      </small>
                      {item.rejectReason && (
                        <br/>
                      )}
                      {item.rejectReason && (
                        <small style={{ color: "#ef4444" }}>
                          Reason: {item.rejectReason}
                        </small>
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
          background: "#fef3c7",
          border: "1px solid #fcd34d",
          borderRadius: "8px",
          fontSize: "13px",
          color: "#92400e",
        }}
      >
        <strong>📋 Verification Request Workflow:</strong>
        <ul style={{ margin: "8px 0 0 20px" }}>
          <li>1️⃣ Click "Send Verification Request" to request user's credentials</li>
          <li>2️⃣ Specify the User DID, Credential Type, and what documents you need</li>
          <li>3️⃣ User receives your request on their Verification Page</li>
          <li>4️⃣ User reviews and <strong>APPROVES</strong> or <strong>REJECTS</strong></li>
          <li>5️⃣ If <strong>Approved</strong> ✅ - You can then verify their documents</li>
          <li>6️⃣ If <strong>Rejected</strong> ❌ - You have no access to their credentials</li>
          <li>⭐ <strong>Important:</strong> User's approval is required before you can verify!</li>
        </ul>
      </div>
    </div>
  );
}

export default VerifierRequestsTable;
