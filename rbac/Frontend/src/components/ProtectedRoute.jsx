import { Navigate } from "react-router-dom";
import { useWallet } from "../contexts/WalletContext";
import { useState, useEffect } from "react";

export const ProtectedRoute = ({ children, requiredRole }) => {
  const { account, isConnecting, userRole } = useWallet();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isConnecting) setLoading(false);
  }, [isConnecting, account, userRole]);

  if (loading || isConnecting) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p>Verifying access...</p>
      </div>
    );
  }
  if (!account) return <Navigate to="/" replace />;
  if (requiredRole === "admin" && userRole !== "admin") return <Navigate to="/dashboard" replace />;
  if (requiredRole === "issuer" && userRole !== "issuer") return <Navigate to="/dashboard" replace />;
  if (requiredRole === "verifier" && userRole !== "verifier") return <Navigate to="/dashboard" replace />;
  if (requiredRole === "user" && !userRole) return <Navigate to="/" replace />;
  return children;
};

export default ProtectedRoute;