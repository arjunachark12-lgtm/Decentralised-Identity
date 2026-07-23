import { useState } from "react";
import { ethers } from "ethers";
import { useWallet } from "../contexts/WalletContext";
import { useNavigate } from "react-router-dom";

function AdminDashboard() {
  const { account, userRoles, userRole, disconnect, grantRole, revokeRole } = useWallet();
  const navigate = useNavigate();
  if (userRole !== "admin") navigate("/dashboard");

  const [targetAddress, setTargetAddress] = useState("");
  const [selectedRole, setSelectedRole] = useState("ISSUER");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const roles = [
    { id: "ISSUER", name: "Issuer" },
    { id: "VERIFIER", name: "Verifier" },
    { id: "REGISTRY_MANAGER", name: "Registry Manager" },
    { id: "CREDENTIAL_ADMIN", name: "Credential Admin" },
    { id: "DID_ADMIN", name: "DID Admin" },
  ];

  const handleGrant = async () => {
    if (!targetAddress || !ethers.isAddress(targetAddress)) {
      setResult({ type: "error", message: "Invalid address" }); return;
    }
    setLoading(true); setResult(null);
    try {
      await grantRole(selectedRole, targetAddress);
      setResult({ type: "success", message: `Granted ${selectedRole} to ${targetAddress.slice(0,6)}...` });
      setTargetAddress("");
    } catch (err) { setResult({ type: "error", message: err.message }); }
    finally { setLoading(false); }
  };

  const handleRevoke = async () => {
    if (!targetAddress || !ethers.isAddress(targetAddress)) {
      setResult({ type: "error", message: "Invalid address" }); return;
    }
    setLoading(true); setResult(null);
    try {
      await revokeRole(selectedRole, targetAddress);
      setResult({ type: "success", message: `Revoked ${selectedRole} from ${targetAddress.slice(0,6)}...` });
      setTargetAddress("");
    } catch (err) { setResult({ type: "error", message: err.message }); }
    finally { setLoading(false); }
  };

  return (
    <div className="admin-container">
      <div className="admin-header">
        <h1>Admin Dashboard</h1>
        <div>
          <span>{account?.slice(0,6)}...{account?.slice(-4)}</span>
          <span className="admin-badge">Admin</span>
          <button onClick={disconnect}>Disconnect</button>
        </div>
      </div>
      <div className="admin-content">
        <div className="card">
          <h2>Role Management</h2>
          <input value={targetAddress} onChange={e => setTargetAddress(e.target.value)} placeholder="0x..." />
          <select value={selectedRole} onChange={e => setSelectedRole(e.target.value)}>
            {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <div className="btn-group">
            <button className="btn-grant" onClick={handleGrant} disabled={loading}>Grant Role</button>
            <button className="btn-revoke" onClick={handleRevoke} disabled={loading}>Revoke Role</button>
          </div>
          {result && <p className={result.type}>{result.message}</p>}
        </div>
        <div className="card">
          <h2>My Roles</h2>
          <div className="roles-list">{userRoles.map((r,i) => <span key={i} className="role-chip">{r}</span>)}</div>
        </div>
      </div>
    </div>
  );
}
export default AdminDashboard;