import { FaUniversity } from "react-icons/fa";

function VerificationTable() {
  const requests = [
    {
      org: "Bank of India",
      email: "boi@example.com",
      data: "Aadhaar Card, PAN Card",
      date: "15 May 2024\n10:30 AM",
    },
    {
      org: "ABC Company",
      email: "hr@abc.com",
      data: "Degree Certificate",
      date: "14 May 2024\n04:20 PM",
    },
    {
      org: "XYZ University",
      email: "verify@xyz.edu",
      data: "Degree Certificate, Aadhaar Card",
      date: "13 May 2024\n11:15 AM",
    },
  ];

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
                <button className="approve-btn">Approve</button>

                <button className="reject-btn">Reject</button>
              </td>

            </tr>

          ))}

        </tbody>

      </table>

    </div>
  );
}

export default VerificationTable;