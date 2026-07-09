import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaShieldAlt,
  FaEye,
  FaEyeSlash,
} from "react-icons/fa";

function Login() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("");

  const handleLogin = () => {
    // Empty field validation
    if (
      email.trim() === "" ||
      password.trim() === "" ||
      role === ""
    ) {
      alert("Please fill all fields.");
      return;
    }

    // Email validation
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      alert("Please enter a valid email address.");
      return;
    }

    // Password validation
    if (password.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }

    // Navigate according to selected role
    if (role === "user") {
      navigate("/dashboard");
    } else if (role === "issuer") {
      navigate("/issuer-dashboard");
    } else if (role === "verifier") {
      navigate("/verifier-dashboard");
    } else if (role === "admin") {
      navigate("/admin-dashboard");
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
          <option value="user">User</option>
          <option value="issuer">Issuer</option>
          <option value="verifier">Verifier</option>
          <option value="admin">Admin</option>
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
            <FaEyeSlash
              className="eye-icon"
              onClick={() => setShowPassword(false)}
            />
          ) : (
            <FaEye
              className="eye-icon"
              onClick={() => setShowPassword(true)}
            />
          )}
        </div>

        {/* Login Button */}
        <button
          className="primary-btn"
          onClick={handleLogin}
        >
          Login
        </button>

        <p className="bottom-text">
          New user?{" "}
          <Link to="/register">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Login;