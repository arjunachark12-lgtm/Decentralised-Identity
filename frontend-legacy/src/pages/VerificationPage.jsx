import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import VerificationTable from "../components/VerificationTable";

function VerificationPage() {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="dashboard-content">
        <Topbar title="Verification Requests" />

        <VerificationTable />
      </div>
    </div>
  );
}

export default VerificationPage;