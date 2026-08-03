import * as React from 'react';
import { Loader2, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { TxState, TxDetails } from '@/hooks/useTransaction';

interface TransactionModalProps {
  state: TxState;
  details: TxDetails;
  isOpen: boolean;
  onClose: () => void;
  title?: string;
}

export function TransactionModal({ state, details, isOpen, onClose, title = "Transaction Status" }: TransactionModalProps) {
  const isCancellable = state === 'IDLE' || state === 'CONFIRMED' || state === 'FAILED';
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open && isCancellable) onClose();
    }}>
      <DialogContent className="sm:max-w-md bg-white border border-gray-200 shadow-xl">
        <DialogHeader>
          <DialogTitle className="text-gray-900">{title}</DialogTitle>
          <DialogDescription className="text-gray-500">
            {state === 'PENDING_SIGNATURE' && "Please sign the transaction in your wallet."}
            {state === 'MINING' && "Waiting for blockchain confirmation..."}
            {state === 'CONFIRMED' && "Transaction confirmed successfully!"}
            {state === 'FAILED' && "Transaction failed."}
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex flex-col items-center justify-center py-6 min-h-[160px]">
          {state === 'PENDING_SIGNATURE' && (
            <div className="flex flex-col items-center animate-pulse text-blue-600">
              <AlertCircle className="h-12 w-12 mb-4" />
              <p className="text-sm font-medium">Awaiting Signature</p>
            </div>
          )}
          
          {state === 'MINING' && (
            <div className="flex flex-col items-center text-green-700">
              <Loader2 className="h-12 w-12 mb-4 animate-spin" />
              <p className="text-sm font-medium">Mining on Network</p>
              {details.hash && (
                <p className="text-xs text-gray-400 mt-4 font-mono max-w-[250px] truncate">
                  Hash: {details.hash}
                </p>
              )}
            </div>
          )}
          
          {state === 'CONFIRMED' && (
            <div className="flex flex-col items-center text-green-600 w-full">
              <CheckCircle2 className="h-12 w-12 mb-4" />
              <div className="w-full space-y-2 mt-4 text-sm bg-gray-50 p-4 rounded-lg border border-gray-100">
                <div className="flex justify-between">
                  <span className="text-gray-500">Block</span>
                  <span className="font-mono text-green-700">{details.blockNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Gas Used</span>
                  <span className="font-mono text-green-700">{details.gasUsed}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Tx Hash</span>
                  <span className="font-mono text-xs text-green-700 max-w-[150px] truncate">{details.hash}</span>
                </div>
              </div>
            </div>
          )}

          {state === 'FAILED' && (() => {
            const isRejection = details.error?.startsWith('Transaction cancelled');
            return (
              <div className="flex flex-col items-center text-red-500 w-full">
                <XCircle className="h-12 w-12 mb-4" />
                <p className="text-xs font-semibold uppercase tracking-wide text-red-400 mb-2">
                  {isRejection ? 'Cancelled' : 'Transaction Failed'}
                </p>
                <div className="w-full mt-1 p-3 bg-red-50 border border-red-200 rounded-lg max-h-[150px] overflow-y-auto">
                  <p className="text-sm text-center break-words text-red-600">
                    {details.error || 'An unknown error occurred'}
                  </p>
                </div>
              </div>
            );
          })()}

        </div>
      </DialogContent>
    </Dialog>
  );
}
