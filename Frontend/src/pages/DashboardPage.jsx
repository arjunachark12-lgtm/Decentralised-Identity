import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import InfoCard from "../components/InfoCard";
import CredentialsTable from "../components/CredentialsTable";

function DashboardPage() {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="dashboard-content">

        <Topbar />

        <div className="cards-row">

          <div className="profile-card">
            <img
              src="https://i.pravatar.cc/100"
              alt="Profile"
              className="avatar"
            />

            <h3>Rahul Sharma</h3>
            <p>rahul@example.com</p>

            <span className="verified-badge">
              Verified
            </span>
          </div>

          <InfoCard
            title="DID"
            value="did:identity:1001"
          />

          <InfoCard
            title="Wallet Address"
            value="0xA1B2...3C4D5E"
          />

          <InfoCard
            title="Verification Status"
            value="Verified"
          />

          <InfoCard
            title="Member Since"
            value="12 May 2024"
          />

        </div>

        {/* Credentials Section */}
        <CredentialsTable />

      </div>
    </div>
  );
}

export default DashboardPage;