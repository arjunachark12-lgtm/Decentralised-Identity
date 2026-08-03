'use client';

import * as React from 'react';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, Upload, FileJson, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { useAccount } from 'wagmi';
import { useTransaction } from '@/hooks/useTransaction';
import { TransactionModal } from '@/components/TransactionModal';
import { VerificationService } from '@/services/verificationService';
import { useEthersSigner } from '@/lib/ethers';
import { vaultDb } from '@/lib/vaultDb';

export default function VerifierVerifyPage() {
  const { address, isConnected } = useAccount();
  const { provider } = useEthersSigner() || {};
  const { txState, txDetails, executeTx, reset } = useTransaction();
  
  const [proofJson, setProofJson] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleVerify = async () => {
    if (!provider || !address) return;
    setErrorMsg('');

    let parsedPackage;
    try {
      parsedPackage = JSON.parse(proofJson);
      if (!parsedPackage.credentialId || !parsedPackage.proof) {
        throw new Error("Invalid Proof Package format. Missing 'credentialId' or 'proof'.");
      }
    } catch (e: any) {
      setErrorMsg(e.message || "Invalid JSON format.");
      return;
    }

    try {
      const verificationService = new VerificationService(provider);
      
      const txPromise = verificationService.verifyCredential(parsedPackage.credentialId, parsedPackage.proof);
      
      await executeTx(txPromise, async (receipt) => {
        // Save history locally to IndexedDB
        await vaultDb.saveVerification({
          id: crypto.randomUUID(),
          credentialId: parsedPackage.credentialId,
          verifierAddress: address,
          timestamp: Date.now(),
          status: 'SUCCESS',
          txHash: receipt.hash,
          blockNumber: receipt.blockNumber
        });
      });
      
    } catch (err: any) {
      console.error(err);
      // In a real scenario we might still want to log failed verifications, but let's stick to successes for now or handle failure in the hook
      setErrorMsg(err.message || "Verification transaction failed.");
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Verify Proof</h1>
          <p className="text-gray-500">Validate a Zero-Knowledge Proof Package submitted by an identity holder.</p>
        </div>

        <Card className="bg-white border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900">
              <FileJson className="h-5 w-5 text-emerald-700" /> Development Proof Package
            </CardTitle>
            <CardDescription className="text-gray-500">
              Paste the JSON proof payload below. This prepares our architecture for Phase 7 where real snarkjs proofs are uploaded.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Proof Package (JSON)</label>
              <textarea 
                rows={10}
                value={proofJson}
                onChange={e => setProofJson(e.target.value)}
                placeholder='{
  "credentialId": "1234567890...",
  "proof": [ ... ]
}'
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
              <p className="text-xs text-gray-500 mt-2">
                For Phase 6 testing, any array for `proof` will be accepted by the smart contract as long as the credential exists and is not revoked.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm font-medium">
                {errorMsg}
              </div>
            )}
            
          </CardContent>
          <CardFooter className="bg-gray-50 border-t border-gray-100 p-6 flex justify-end items-center rounded-b-xl">
            <Button 
              onClick={handleVerify} 
              disabled={!isConnected || (txState as string) !== 'IDLE' || !proofJson} 
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm"
            >
              {(txState as string) !== 'IDLE' ? 'Verifying On-Chain...' : 'Verify Proof Package'}
            </Button>
          </CardFooter>
        </Card>

        {(txState as string) !== 'IDLE' && (
          <TransactionModal 
            isOpen={(txState as string) !== 'IDLE'} 
            state={txState} 
            details={txDetails} 
            onClose={() => {
              if ((txState as string) === 'FAILED') {
                // Optionally handle failure specifically
              }
              reset();
            }} 
            title="Zero-Knowledge Verification"
          />
        )}
        
      </motion.div>
    </div>
  );
}
