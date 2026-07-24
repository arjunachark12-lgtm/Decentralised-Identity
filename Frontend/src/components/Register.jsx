import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { connectWallet, getAccountRoles, grantRole } from "../utils/blockchain";

function Register() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [dob, setDob] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("user");
  const [walletAddress, setWalletAddress] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConnect = async () => {
    const addr = await connectWallet();
    if (addr) {
      setWalletAddress(addr);
      // Check if already registered
      const roles = await getAccountRoles(addr).catch(() => []);
      if (roles.length > 0) {
        alert("Wallet already has a registered role! Redirecting to login.");
        navigate("/");
      }
    }
  };

  const handleRegister = async () => {
    if (!walletAddress) {
      alert("Please connect your MetaMask wallet first.");
      return;
    }
    if (!fullName || !address || !dob || !email || !phone || !password || !confirmPassword) {
      alert("Please fill all the fields.");
      return;
    }
    if (password !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      // Save user profile to localStorage (off-chain)
      const user = {
        fullName,
        address,
        dob,
        email,
        phone,
        password,
        role,
        walletAddress,
      };
      localStorage.setItem("user", JSON.stringify(user));

      // Grant role on-chain via RBACManager contract
      // Note: The admin (deployer) must have already set up the RBACManager
      // This assumes the registering user is calling grantRole
      // In production, this would be called by an admin or a registration contract
      await grantRole(role, walletAddress);

      alert(`Registration Successful! You are registered as ${role}.`);
      navigate("/");
    } catch (err) {
      console.error("Registration error:", err);
      alert(`Registration failed: ${err.message || "Unknown error"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="register-card">
      <div className="title">
        <h2>Identity Registration</h2>
        <p>Create your decentralized digital identity</p>
      </div>

      {/* Wallet Connection */}
      <div style={{ marginBottom: "20px", textAlign: "center" }}>
        {!walletAddress ? (
          <button
            className="primary-btn"
            onClick={handleConnect}
            style={{ width: "100%" }}
          >
            🦊 Connect MetaMask First
          </button>
        ) : (
          <p style={{ color: "#81c784", fontSize: "0.9rem" }}>
            ✅ Wallet Connected: {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
          </p>
        )}
      </div>

      <div className="grid">
        <div>
          <label>Full Name</label>
          <input
            type="text"
            placeholder="Enter your full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>

        <div>
          <label>Address</label>
          <input
            type="text"
            placeholder="Enter your address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>

        <div>
          <label>Date of Birth</label>
          <input
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
          />
        </div>

        <div>
          <label>Email</label>
          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <label>Phone Number</label>
          <input
            type="text"
            placeholder="Enter phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div>
          <label>Upload Photo</label>
          <input
            type="file"
            onChange={(e) => setPhoto(e.target.files[0])}
          />
        </div>

        <div>
          <label>Password</label>
          <input
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div>
          <label>Confirm Password</label>
          <input
            type="password"
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        {/* Role Selection */}
        <div style={{ gridColumn: "span 2" }}>
          <label>Select Your Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(255,255,255,0.08)",
              color: "#e0e0e0",
              fontSize: "0.95rem",
              outline: "none",
            }}
          >
            <option value="user">👤 User</option>
            <option value="issuer">🏛️ Issuer</option>
            <option value="verifier">✅ Verifier</option>
            <option value="admin">⚙️ Admin</option>
          </select>
        </div>
      </div>

      <button
        className="primary-btn register-btn"
        onClick={handleRegister}
        disabled={isSubmitting || !walletAddress}
      >
        {isSubmitting ? "Registering on blockchain..." : "Register Identity"}
      </button>

      <p className="bottom-text">
        Already have an account? <Link to="/">Login</Link>
      </p>
    </div>
  );
}

export default Register;