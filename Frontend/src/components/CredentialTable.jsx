import { FaEye, FaUpload } from "react-icons/fa";

function CredentialTable() {
  const credentials = [
    {
      document: "Aadhaar Card",
      status: "Verified",
      date: "12 May 2024",
    },
    {
      document: "PAN Card",
      status: "Verified",
      date: "12 May 2024",
    },
    {
      document: "Degree Certificate",
      status: "Verified",
      date: "12 May 2024",
    },
    {
      document: "Birth Certificate",
      status: "Pending",
      date: "15 May 2024",
    },
    {
      document: "Passport",
      status: "Pending",
      date: "15 May 2024",
    },
  ];

  return (
    <div className="credential-container">

      <div className="credential-header">

        <div>
          <h3>Credential Management</h3>
          <p>Manage your uploaded credentials</p>
        </div>

        <button className="upload-btn">
          <FaUpload />
          Upload Credential
        </button>

      </div>

      <table className="credential-table">

        <thead>
          <tr>
            <th>Document Type</th>
            <th>Status</th>
            <th>Upload Date</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>

          {credentials.map((item, index) => (
            <tr key={index}>

              <td>{item.document}</td>

              <td>
                <span
                  className={
                    item.status === "Verified"
                      ? "verified"
                      : "pending"
                  }
                >
                  {item.status}
                </span>
              </td>

              <td>{item.date}</td>

              <td>
                <FaEye className="view-icon" />
              </td>

            </tr>
          ))}

        </tbody>

      </table>

      <p className="table-footer">
        Showing 1 to 5 of 5 entries
      </p>

    </div>
  );
}

export default CredentialTable;