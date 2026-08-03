import { useState, useRef, useEffect } from "react";
import { FaEye, FaUpload, FaTrash } from "react-icons/fa";

function CredentialTable() {
  const fileInputRef = useRef(null);

  const defaultCredentials = [
    {
      document: "Aadhaar Card",
      status: "Verified",
      date: "12 May 2024",
      file: null,
    },
    {
      document: "PAN Card",
      status: "Verified",
      date: "12 May 2024",
      file: null,
    },
    {
      document: "Degree Certificate",
      status: "Verified",
      date: "12 May 2024",
      file: null,
    },
    {
      document: "Birth Certificate",
      status: "Pending",
      date: "15 May 2024",
      file: null,
    },
    {
      document: "Passport",
      status: "Pending",
      date: "15 May 2024",
      file: null,
    },
  ];

  const [credentials, setCredentials] = useState(() => {
    const saved = localStorage.getItem("credentials");
    return saved ? JSON.parse(saved) : defaultCredentials;
  });

  useEffect(() => {
    localStorage.setItem("credentials", JSON.stringify(credentials));
  }, [credentials]);

  const handleUploadClick = () => {
    fileInputRef.current.click();
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];

    if (!file) return;

    const documentType = prompt(
      "Enter Document Type (Example: Driving License)"
    );

    if (!documentType) {
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const today = new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

      const newCredential = {
        document: documentType,
        status: "Pending",
        date: today,
        file: reader.result,
      };

      setCredentials((prev) => [...prev, newCredential]);
    };

    reader.readAsDataURL(file);

    event.target.value = "";
  };

  const handleView = (file) => {
    if (!file) {
      alert("No file available for this document.");
      return;
    }

    window.open(file, "_blank");
  };

  const handleDelete = (index) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this credential?"
    );

    if (!confirmDelete) return;

    const updatedCredentials = credentials.filter((_, i) => i !== index);
    setCredentials(updatedCredentials);
  };

  return (
    <div className="credential-container">
      <div className="credential-header">
        <div>
          <h3>Credential Management</h3>
          <p>Manage your uploaded credentials</p>
        </div>

        <button
          className="upload-btn"
          onClick={handleUploadClick}
        >
          <FaUpload />
          Upload Credential
        </button>

        <input
          type="file"
          ref={fileInputRef}
          style={{ display: "none" }}
          onChange={handleFileUpload}
        />
      </div>

      <table className="credential-table">
        <thead>
          <tr>
            <th>Document Type</th>
            <th>Status</th>
            <th>Upload Date</th>
            <th>Action</th>
            <th>Delete</th>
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
                <FaEye
                  className="view-icon"
                  style={{ cursor: "pointer" }}
                  onClick={() => handleView(item.file)}
                />
              </td>

              <td>
                <FaTrash
                  className="delete-icon"
                  style={{
                    cursor: "pointer",
                    color: "#dc3545",
                  }}
                  onClick={() => handleDelete(index)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="table-footer">
        Showing 1 to {credentials.length} of {credentials.length} entries
      </p>
    </div>
  );
}

export default CredentialTable;