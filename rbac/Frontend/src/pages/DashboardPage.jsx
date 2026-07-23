import { useWallet } from "../contexts/WalletContext";
import { useNavigate } from "react-router-dom";

function DashboardPage() {
  const { account, userRoles, userRole, disconnect, isAdmin } = useWallet();
  const navigate = useNavigate();
  if (isAdmin || userRole === "admin") navigate("/admin-dashboard");

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h1>User Dashboard</h1>
        <div>
          <span>{account?.slice(0,6)}...{account?.slice(-4)}</span>
          <button onClick={disconnect}>Disconnect</button>
        </div>
      </div>
      <div className="dashboard-content">
        <div className="card">
          <h2>Your Role</h2>
          <p className="role-name">{userRole ? userRole.charAt(0).toUpperCase() + userRole.slice(1) : "No Role"}</p>
        </div>
        <div className="card">
          <h2>Assigned Roles</h2>
          <ul>{userRoles.map((r,i) => <li key={i}>{r}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}
export default DashboardPage;