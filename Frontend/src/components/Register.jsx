import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { connectWallet, getConnectedAccounts, getSigner } from "../utils/metamask";
import { getIdentityRegistry } from "../utils/contracts";

function Register() {
  const navigate = useNavigate();

  const [walletAddress, setWalletAddress] = useState("");
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [ipfsCid, setIpfsCid] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadConnectedWallet = async () => {
      if (!window.ethereum) return;

      try {
        const accounts = await getConnectedAccounts();
        if (accounts.length > 0) {
          setWalletAddress(accounts[0]);
        }
      } catch (error) {
        console.error("Failed to load connected wallet:", error);
      }
    };

    const handleAccountsChanged = (accounts) => {
      if (accounts.length > 0) {
        setWalletAddress(accounts[0]);
      } else {
        setWalletAddress("");
      }
    };

    loadConnectedWallet();
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", handleAccountsChanged);
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      }
    };
  }, []);

  const handleConnectWallet = async () => {
    const account = await connectWallet();
    if (account) {
      setWalletAddress(account);
    }
  };

  const handleRegister = async () => {
    if (
      !walletAddress ||
      !fullName ||
      !dob ||
      !email ||
      !phone ||
      !ipfsCid ||
      !password ||
      !confirmPassword
    ) {
      alert("Please fill all the fields and connect your wallet.");
      return;
    }

    if (password !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      const signer = await getSigner();
      const identityRegistry = getIdentityRegistry(signer);
      const tx = await identityRegistry.registerIdentity(ipfsCid);
      await tx.wait();

      localStorage.setItem(
        "user",
        JSON.stringify({ fullName, walletAddress, dob, email, phone })
      );

      alert("Identity registered on-chain successfully!");
      navigate("/dashboard");
    } catch (error) {
      console.error(error);
      alert(
        error?.message ||
          "Failed to register identity. Ensure your wallet is connected and the CID is valid."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-card">
      <div className="title">
        <h2>Identity Registration</h2>
        <p>Create your decentralized digital identity</p>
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
          <label>Wallet Address</label>
          <input
            type="text"
            placeholder="Connect wallet to populate"
            value={walletAddress}
            readOnly
          />
          {!walletAddress && (
            <button
              className="primary-btn"
              style={{ marginTop: "10px" }}
              onClick={handleConnectWallet}
            >
              Connect MetaMask
            </button>
          )}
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
          <label>Identity Document IPFS CID</label>
          <input
            type="text"
            placeholder="Paste your IPFS CID"
            value={ipfsCid}
            onChange={(e) => setIpfsCid(e.target.value)}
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

      </div>

      <button
        className="primary-btn register-btn"
        onClick={handleRegister}
      >
        Register Identity
      </button>

      <p className="bottom-text">
        Already have an account?{" "}
        <Link to="/">Login</Link>
      </p>
    </div>
  );
}

export default Register;