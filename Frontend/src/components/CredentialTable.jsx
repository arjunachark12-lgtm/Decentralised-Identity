import { useState, useRef, useEffect } from "react";
import { FaEye, FaUpload, FaTrash, FaSpinner } from "react-icons/fa";
import { uploadToIPFS, getIPFSGatewayURL } from "../utils/ipfs";

function CredentialTable() {
  const fileInputRef = useRef(null);

  const defaultCredentials = [
    {
      document: "Aadhaar Card",
      status: "Verified",
      date: "12 May 2024",
      file: null,
      ipfsCid: null,
    },
    {
      document: "PAN Card",
      status: "Verified",
      date: "12 May 2024",
      file: null,
      ipfsCid: null,
    },
    {
      document: "Degree Certificate",
      status: "Verified",
      date: "12 May 2024",
      file: null,
      ipfsCid: null,
    },
    {
      document: "Birth Certificate",
      status: "Pending",
      date: "15 May 2024",
      file: null,
      ipfsCid: null,
    },
    {
      document: "Passport",
      status: "Pending",
      date: "15 May 2024",
      file: null,
      ipfsCid: null,
    },
  ];

  const [credentials, setCredentials] = useState(() => {
    const saved = localStorage.getItem("credentials");
    return saved ? JSON.parse(saved) : defaultCredentials;
  });

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    localStorage.setItem("credentials", JSON.stringify(credentials));
  }, [credentials]);

  const handleUploadClick = () => {
    fileInputRef.current.click();
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];

    if (!file) return;

    const documentType = prompt(
      "Enter Document Type (Example: Driving License)"
    );

    if (!documentType) {
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);
      setUploadError("");

      // Upload file to IPFS
      const { cid: ipfsCid, mocked } = await uploadToIPFS(
        file,
        `${documentType}-${Date.now()}`
      );

      // Read file as base64 for preview
      const reader = new FileReader();
      reader.onload = () => {
        const today = new Date().toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });

        const newCredential = {
          document: documentType,
          status: mocked ? "Pending" : "Uploaded to IPFS",
          date: today,
          file: reader.result,
          ipfsCid: ipfsCid,
        };

        setCredentials((prev) => [...prev, newCredential]);
        alert(
          `Document uploaded to IPFS successfully!\nCID: ${ipfsCid}${
            mocked ? "\n(Mock - for development only)" : ""
          }`
        );
      };

      reader.readAsDataURL(file);
    } catch (error) {
      console.error("File upload error:", error);
      setUploadError(
        error?.message || "Failed to upload document to IPFS"
      );
      alert(`Upload failed: ${error?.message}`);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const handleView = (file, ipfsCid) => {
    if (!file && !ipfsCid) {
      alert("No file available for this document.");
      return;
    }

    // If IPFS CID is available, open from IPFS
    if (ipfsCid) {
      const ipfsUrl = getIPFSGatewayURL(ipfsCid);
      window.open(ipfsUrl, "_blank");
      return;
    }

    // Otherwise use local file
    if (file) {
      window.open(file, "_blank");
    }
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
          disabled={uploading}
        >
          {uploading ? (
            <>
              <FaSpinner className="spin" /> Uploading to IPFS...
            </>
          ) : (
            <>
              <FaUpload /> Upload Credential
            </>
          )}
        </button>

        <input
          type="file"
          ref={fileInputRef}
          style={{ display: "none" }}
          onChange={handleFileUpload}
        />
      </div>

      {uploadError && (
        <div
          style={{
            backgroundColor: "#fee",
            color: "#c00",
            padding: "12px",
            borderRadius: "4px",
            marginBottom: "12px",
          }}
        >
          {uploadError}
        </div>
      )}

      <table className="credential-table">
        <thead>
          <tr>
            <th>Document Type</th>
            <th>Status</th>
            <th>Upload Date</th>
            <th>IPFS CID</th>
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
                      : item.status.includes("IPFS")
                      ? "verified"
                      : "pending"
                  }
                >
                  {item.status}
                </span>
              </td>

              <td>{item.date}</td>

              <td>
                <span
                  style={{
                    fontSize: "0.85em",
                    color: "#666",
                    fontFamily: "monospace",
                  }}
                >
                  {item.ipfsCid ? `${item.ipfsCid.slice(0, 10)}...` : "N/A"}
                </span>
              </td>

              <td>
                <FaEye
                  className="view-icon"
                  style={{ cursor: "pointer" }}
                  onClick={() => handleView(item.file, item.ipfsCid)}
                  title="View document"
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
                  title="Delete document"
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