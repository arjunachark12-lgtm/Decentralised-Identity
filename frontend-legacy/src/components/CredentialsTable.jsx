import { FaChevronRight, FaIdCard } from "react-icons/fa";

function CredentialsTable() {
  const credentials = [
    {
      name: "Aadhaar Card",
      status: "Verified",
      date: "12 May 2024",
    },
    {
      name: "PAN Card",
      status: "Verified",
      date: "12 May 2024",
    },
    {
      name: "Degree Certificate",
      status: "Verified",
      date: "12 May 2024",
    },
  ];

  return (
    <div className="credentials-card">

      <h3>Credentials</h3>

      {credentials.map((item, index) => (
        <div className="credential-row" key={index}>

          <div className="credential-name">
            <FaIdCard />
            <span>{item.name}</span>
          </div>

          <span className="status">{item.status}</span>

          <span className="date">{item.date}</span>

          <FaChevronRight className="arrow" />

        </div>
      ))}

      <button className="manage-btn">
        Manage Identity
      </button>

    </div>
  );
}

export default CredentialsTable;