import { useState } from "react";
import { FaWallet, FaCheckCircle } from "react-icons/fa";
import { connectWallet } from "../utils/metamask";

function WalletCard({ role }) {
  const [walletAddress, setWalletAddress] = useState("");
  const [did, setDid] = useState("");

  const handleConnectWallet = async () => {
    const account = await connectWallet();

    if (account) {
      setWalletAddress(account);

      // DID generated from wallet address
      setDid(`did:ethr:${account}`);
    }
  };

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

        </div>

      )}

    </div>
  );
}

export default WalletCard;