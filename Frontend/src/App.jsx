import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./App.css";

import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import CredentialPage from "./pages/CredentialPage";
import VerificationPage from "./pages/VerificationPage";
import ProfilePage from "./pages/ProfilePage";
import IssuerDashboard from "./pages/IssuerDashboard";
import VerifierDashboard from "./pages/VerifierDashboard";

// RBAC Admin routes — kept in a separate subfolder for clean organization
import { WalletProvider as RBACWalletProvider } from "./rbac/contexts/WalletContext";
import RBACLoginPage from "./rbac/pages/LoginPage";
import RBACDashboardPage from "./rbac/pages/DashboardPage";
import RBACAdminDashboard from "./rbac/pages/AdminDashboard";
import RBACProtectedRoute from "./rbac/components/ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Main DApp Routes */}
        <Route path="/" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/credentials" element={<CredentialPage />} />
        <Route path="/verification" element={<VerificationPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/issuer-dashboard" element={<IssuerDashboard />} />
        <Route path="/verifier-dashboard" element={<VerifierDashboard />} />

        {/* RBAC Admin Routes — integrated into the same app */}
        <Route path="/rbac/*" element={
          <RBACWalletProvider>
            <Routes>
              <Route path="/" element={<RBACLoginPage />} />
              <Route path="/dashboard" element={<RBACProtectedRoute requiredRole="user"><RBACDashboardPage /></RBACProtectedRoute>} />
              <Route path="/admin" element={<RBACProtectedRoute requiredRole="admin"><RBACAdminDashboard /></RBACProtectedRoute>} />
            </Routes>
          </RBACWalletProvider>
        } />
      </Routes>
    </BrowserRouter>
  );
}

export default App;