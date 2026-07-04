import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaShieldAlt, FaEye, FaEthereum } from "react-icons/fa";

function Login() {
  const navigate = useNavigate(); // <-- ADD THIS

  const [showPassword, setShowPassword] = useState(false);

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

        <label>Email</label>
        <input
          type="email"
          placeholder="Enter your email"
        />

        <label>Password</label>

        <div className="password-box">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
          />

          <FaEye
            className="eye-icon"
            onClick={() => setShowPassword(!showPassword)}
          />
        </div>

        <button
          className="primary-btn"
          onClick={() => navigate("/dashboard")}
        >
          Login
        </button>

        <div className="divider">OR</div>

        <button
          className="metamask-btn"
          onClick={() => alert("MetaMask feature coming soon!")}
        >
          <FaEthereum />
          Connect MetaMask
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