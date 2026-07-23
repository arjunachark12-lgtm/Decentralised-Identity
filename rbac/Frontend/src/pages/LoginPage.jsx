import { useWallet } from "../contexts/WalletContext";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

function LoginPage() {
  const { account, isConnecting, error, connect, userRole, isAdmin } = useWallet();
  const navigate = useNavigate();

  useEffect(() => {
    if (account && userRole) {
      if (isAdmin || userRole === "admin") navigate("/admin-dashboard");
      else navigate("/dashboard");
    }
  }, [account, userRole, isAdmin, navigate]);

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>RBAC Manager</h1>
        <p>Role-Based Access Control for Decentralised Identity</p>
        {!account ? (
          <>
            <p>Connect your MetaMask wallet to manage roles.</p>
            <button className="connect-button" onClick={connect} disabled={isConnecting}>
              {isConnecting ? "Connecting..." : "Connect Wallet"}
            </button>
            {error && <p className="error">{error}</p>}
          </>
        ) : (
          <p>Connected: {account.slice(0,6)}...{account.slice(-4)}</p>
        )}
      </div>
    </div>
  );
}
export default LoginPage;