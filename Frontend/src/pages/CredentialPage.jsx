import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import CredentialTable from "../components/CredentialTable";

function CredentialPage() {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="dashboard-content">
        <Topbar title="Credential Management" />

        <CredentialTable />
      </div>
    </div>
  );
}

export default CredentialPage;