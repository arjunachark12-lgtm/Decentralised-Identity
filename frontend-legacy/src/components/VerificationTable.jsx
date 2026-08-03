import { useState, useEffect } from "react";
import { FaUniversity } from "react-icons/fa";

function VerificationTable() {
  const defaultRequests = [
    {
      org: "Bank of India",
      email: "boi@example.com",
      data: "Aadhaar Card, PAN Card",
      date: "15 May 2024\n10:30 AM",
      status: "Pending",
    },
    {
      org: "ABC Company",
      email: "hr@abc.com",
      data: "Degree Certificate",
      date: "14 May 2024\n04:20 PM",
      status: "Pending",
    },
    {
      org: "XYZ University",
      email: "verify@xyz.edu",
      data: "Degree Certificate, Aadhaar Card",
      date: "13 May 2024\n11:15 AM",
      status: "Pending",
    },
  ];

  const [requests, setRequests] = useState(() => {
    const saved = localStorage.getItem("verificationRequests");
    return saved ? JSON.parse(saved) : defaultRequests;
  });

  useEffect(() => {
    localStorage.setItem(
      "verificationRequests",
      JSON.stringify(requests)
    );
  }, [requests]);

  const handleApprove = (index) => {
    const updated = [...requests];
    updated[index].status = "Approved";
    setRequests(updated);
  };

  const handleReject = (index) => {
    const updated = [...requests];
    updated[index].status = "Rejected";
    setRequests(updated);
  };

  return (
    <div className="verification-container">
      <h3>Verification Requests</h3>
      <p>Review and manage verification requests</p>

      <table className="verification-table">
        <thead>
          <tr>
            <th>Organization</th>
            <th>Requested Data</th>
            <th>Requested On</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {requests.map((item, index) => (
            <tr key={index}>
              <td>
                <div className="org-cell">
                  <FaUniversity />

                  <div>
                    <strong>{item.org}</strong>
                    <br />
                    <small>{item.email}</small>
                  </div>
                </div>
              </td>

              <td>{item.data}</td>

              <td style={{ whiteSpace: "pre-line" }}>
                {item.date}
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
                  {item.status}
                </span>
              </td>

              <td>
                {item.status === "Pending" ? (
                  <>
                    <button
                      className="approve-btn"
                      onClick={() => handleApprove(index)}
                    >
                      Approve
                    </button>

                    <button
                      className="reject-btn"
                      onClick={() => handleReject(index)}
                    >
                      Reject
                    </button>
                  </>
                ) : (
                  <strong>{item.status}</strong>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default VerificationTable;