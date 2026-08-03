/**
 * WalletContext.jsx
 * Global React context so any component can call useWalletContext()
 * to get the connected wallet + contract instances without prop drilling.
 */
import { createContext, useContext } from "react";
import { useWallet }    from "../hooks/useWallet";
import { useContracts } from "../hooks/useContracts";

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const wallet    = useWallet();
  const contracts = useContracts(wallet.signer ?? wallet.provider);

  return (
    <WalletContext.Provider value={{ ...wallet, ...contracts }}>
      {children}
    </WalletContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWalletContext() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWalletContext must be used inside <WalletProvider>");
  return ctx;
}
