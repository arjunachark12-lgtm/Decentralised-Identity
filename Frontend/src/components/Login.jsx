import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaShieldAlt, FaEye, FaEyeSlash } from "react-icons/fa";
import { connectWallet, hasRole, getAccountRoles } from "../utils/blockchain";

function Login() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  // Auto-detect wallet on mount
  useEffect(() => {
    const checkWallet = async () => {
      if (window.ethereum) {
        const accounts = await window.ethereum.request({ method: "eth_accounts" });
        if (accounts.length > 0) {
          setWalletAddress(accounts[0]);
        }
      }
    };
    checkWallet();
  }, []);

  const handleConnect = async () => {
    setIsConnecting(true);
    const addr = await connectWallet();
    if (addr) {
      setWalletAddress(addr);
      // Auto-detect role from blockchain
      try {
        const roles = await getAccountRoles(addr);
        if (roles.length > 0) {
          const primaryRole = roles[0].toLowerCase();
          setRole(primaryRole);
        }
      } catch (err) {
        console.log("Could not detect roles:", err);
      }
    }
    setIsConnecting(false);
  };

  const handleLogin = async () => {
    if (!walletAddress) {
      alert("Please connect your MetaMask wallet first.");
      return;
    }
    if (!email.trim() || !password.trim() || !role) {
      alert("Please fill all fields.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) {
      alert("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }

    setIsVerifying(true);
    try {
      // Verify role on-chain
      const hasRequiredRole = await hasRole(role, walletAddress);
      if (!hasRequiredRole) {
        alert(`Your wallet does not have the "${role}" role on the blockchain. Please register first.`);
        setIsVerifying(false);
        return;
      }

      // Save login state
      localStorage.setItem("loggedIn", "true");
      localStorage.setItem("userRole", role);
      localStorage.setItem("walletAddress", walletAddress);

      // Navigate according to role
      if (role === "user") {
        navigate("/dashboard");
      } else if (role === "issuer") {
        navigate("/issuer-dashboard");
      } else if (role === "verifier") {
        navigate("/verifier-dashboard");
      } else if (role === "admin") {
        navigate("/admin-dashboard");
      }
    } catch (err) {
      console.error("Login error:", err);
      alert(`Login failed: ${err.message || "Could not verify role on blockchain"}`);
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="login-card">
      {/* Left Side */}
      <div className="left-panel">
        <FaShieldAlt className="shield-icon" />
        <h1>Decentralized</h1>
        <h1>Identity System</h1>
        <p>Secure. Private. Verified.</p>
        <div className="big-icon">
          <FaShieldAlt />
        </div>
      </div>

      {/* Right Side */}
      <div className="right-panel">
        <h2>Welcome Back</h2>
        <p>Login to access your identity portal</p>

        {/* Wallet Connection */}
        <label>Wallet</label>
        {!walletAddress ? (
          <button
            className="primary-btn"
            onClick={handleConnect}
            disabled={isConnecting}
            style={{ width: "100%", marginBottom: "12px" }}
          >
            {isConnecting ? "Connecting..." : "🦊 Connect MetaMask"}
          </button>
        ) : (
          <p style={{ color: "#81c784", fontSize: "0.85rem", marginBottom: "12px" }}>
            ✅ Connected: {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
          </p>
        )}

        {/* Email */}
        <label>Email</label>
        <input
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        {/* Role */}
        <label>Role</label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="">Select Role</option>
          <option value="user">👤 User</option>
          <option value="issuer">🏛️ Issuer</option>
          <option value="verifier">✅ Verifier</option>
          <option value="admin">⚙️ Admin</option>
        </select>

        {/* Password */}
        <label>Password</label>
        <div className="password-box">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {showPassword ? (
            <FaEyeSlash className="eye-icon" onClick={() => setShowPassword(false)} />
          ) : (
            <FaEye className="eye-icon" onClick={() => setShowPassword(true)} />
          )}
        </div>

        {/* Login Button */}
        <button
          className="primary-btn"
          onClick={handleLogin}
          disabled={isVerifying || !walletAddress}
        >
          {isVerifying ? "Verifying on blockchain..." : "Login"}
        </button>

        <p className="bottom-text">
          New user? <Link to="/register">Register</Link>
        </p>
      </div>
    </div>
  );
}

export default Login;