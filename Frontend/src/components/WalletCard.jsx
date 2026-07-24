import { useState, useEffect } from "react";
import { FaWallet, FaCheckCircle } from "react-icons/fa";
import { connectWallet, getConnectedAccounts } from "../utils/metamask";
import { getContracts, formatDidString } from "../utils/contracts";

function WalletCard({ role }) {
  const [walletAddress, setWalletAddress] = useState("");
  const [did, setDid] = useState("");
  const [didActive, setDidActive] = useState(false);

  const loadDidState = async (account) => {
    try {
      const { didRegistry } = await getContracts(false);
      const didString = await didRegistry.toDIDString(account);
      const active = await didRegistry.isDIDActive(account);
      setDid(didString);
      setDidActive(active);
    } catch {
      setDid(formatDidString(account));
      setDidActive(false);
    }
  };

  useEffect(() => {
    const loadConnectedWallet = async () => {
      if (!window.ethereum) return;

      try {
        const accounts = await getConnectedAccounts();
        if (accounts.length > 0) {
          setWalletAddress(accounts[0]);
          await loadDidState(accounts[0]);
        }
      } catch (error) {
        console.error("Failed to load connected wallet:", error);
      }
    };

    const handleAccountsChanged = async (accounts) => {
      if (accounts.length > 0) {
        setWalletAddress(accounts[0]);
        await loadDidState(accounts[0]);
      } else {
        setWalletAddress("");
        setDid("");
        setDidActive(false);
      }
    };

    loadConnectedWallet();

    if (window.ethereum) {
      window.ethereum.on("accountsChanged", handleAccountsChanged);
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener(
          "accountsChanged",
          handleAccountsChanged
        );
      }
    };
  }, []);

  const handleConnectWallet = async () => {
    const account = await connectWallet();

    if (account) {
      setWalletAddress(account);
      await loadDidState(account);
    }
  };

  useEffect(() => {
    if (walletAddress) {
      loadDidState(walletAddress);
    }
  }, [walletAddress]);

  return (
    <div className="wallet-card">

      <div className="wallet-header">
        <FaWallet className="wallet-icon" />

        <div>
          <h2>{role} Identity</h2>
          <p>Connect your MetaMask wallet</p>
        </div>
      </div>

      {!walletAddress ? (

        <button
          className="wallet-btn"
          onClick={handleConnectWallet}
        >
          🦊 Connect MetaMask
        </button>

      ) : (

        <div className="wallet-success">

          <div className="wallet-connected">

            <FaCheckCircle />

            <span>Wallet Connected</span>

          </div>

          <div className="wallet-info">

            <label>Wallet Address</label>

            <p>{walletAddress}</p>

          </div>

          <div className="wallet-info">

            <label>{role} DID</label>

            <p>{did}</p>

          </div>

          <div className="wallet-info">
            <label>DID Status</label>
            <p>{didActive ? "Active" : "Inactive"}</p>
          </div>

        </div>

      )}

    </div>
  );
}

export default WalletCard;