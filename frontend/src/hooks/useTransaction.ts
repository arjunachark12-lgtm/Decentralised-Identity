import { useState } from 'react';
import { ethers } from 'ethers';
import { decodeContractError } from '@/lib/errorDecoder';
import { useEthersProvider } from '@/lib/ethers';

export type TxState = 'IDLE' | 'PENDING_SIGNATURE' | 'MINING' | 'CONFIRMED' | 'FAILED';

export interface TxDetails {
  hash?: string;
  blockNumber?: number;
  gasUsed?: string;
  error?: string;
}

export function useTransaction() {
  const readProvider = useEthersProvider();
  const [txState, setTxState] = useState<TxState>('IDLE');
  const [txDetails, setTxDetails] = useState<TxDetails>({});

  const reset = () => {
    setTxState('IDLE');
    setTxDetails({});
  };

  const executeTx = async (
    txPromise: Promise<ethers.TransactionResponse>,
    onSuccess?: (receipt: ethers.TransactionReceipt) => void
  ) => {
    reset();
    setTxState('PENDING_SIGNATURE');
    try {
      const tx = await txPromise;
      setTxState('MINING');
      setTxDetails({ hash: tx.hash });

      // 🚨 EXPERT FIX: NEVER use tx.wait() because it polls MetaMask!
      // Always hand off block polling to the Alchemy readProvider.
      let receipt;
      if (readProvider) {
        receipt = await readProvider.waitForTransaction(tx.hash);
      } else {
        receipt = await tx.wait(); // Fallback if no alchemy
      }
      
      if (!receipt) throw new Error('Transaction receipt is null');

      if (receipt.status === 1) {
        setTxState('CONFIRMED');
        setTxDetails({
          hash: receipt.hash,
          blockNumber: receipt.blockNumber,
          gasUsed: receipt.gasUsed.toString(),
        });
        if (onSuccess) onSuccess(receipt);
      } else {
        throw new Error('Transaction reverted by the EVM');
      }
    } catch (err: unknown) {
      console.error('Transaction failed:', err);
      setTxState('FAILED');

      const { message } = decodeContractError(err);
      setTxDetails(prev => ({ ...prev, error: message }));
      // Intentionally not re-throwing to avoid unhandled promise rejections
    }
  };

  return { txState, txDetails, executeTx, reset };
}

