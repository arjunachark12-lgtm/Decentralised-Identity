'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { useAccount } from 'wagmi';
import { useIdentity } from '@/hooks/useIdentity';
import { useDID } from '@/hooks/useDID';
import { useTransaction } from '@/hooks/useTransaction';
import { TransactionModal } from '@/components/TransactionModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { UserCircle, Fingerprint, CheckCircle2, ArrowRight } from 'lucide-react';

export function OnboardingWizard({ onComplete }: { onComplete: () => void }) {
  const { address, isConnected } = useAccount();
  const { status, loading: idLoading, register, refresh: refreshId } = useIdentity(address);
  const { didDoc, loading: didLoading, createDID, refresh: refreshDid } = useDID(address);
  
  const { txState, txDetails, executeTx, reset } = useTransaction();
  const [currentStep, setCurrentStep] = React.useState(1);

  // If status is 2 (ACTIVE) and DID exists, we are done
  const hasIdentity = status >= 2;
  const hasDID = !!didDoc && !didDoc.deactivated;

  React.useEffect(() => {
    if (hasIdentity && hasDID) {
      onComplete();
    } else if (hasIdentity && !hasDID) {
      setCurrentStep(2);
    } else {
      setCurrentStep(1);
    }
  }, [hasIdentity, hasDID, onComplete]);

  const handleCreateIdentity = async () => {
    await executeTx(register(), async () => {
      await refreshId();
      setCurrentStep(2);
    });
  };

  const handleCreateDID = async () => {
    await executeTx(createDID(), async () => {
      await refreshDid();
      onComplete();
    });
  };

  if (!isConnected) return null;

  return (
    <div className="max-w-2xl mx-auto py-12">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">Welcome to zkIdentity</h1>
        <p className="text-gray-500 mt-2 text-lg">Let's set up your decentralized digital identity in two simple steps.</p>
      </motion.div>

      <div className="flex flex-col gap-6 relative">
        {/* Step 1 */}
        <Card className={`border-2 transition-all duration-300 ${currentStep === 1 ? 'border-green-600 shadow-md ring-4 ring-green-50' : 'border-gray-200 opacity-60'}`}>
          <CardHeader className="flex flex-row items-start gap-4 pb-2">
            <div className={`p-3 rounded-full ${hasIdentity ? 'bg-green-100 text-green-700' : currentStep === 1 ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
              {hasIdentity ? <CheckCircle2 className="w-6 h-6" /> : <UserCircle className="w-6 h-6" />}
            </div>
            <div className="flex-1">
              <CardTitle className="text-xl">Step 1: Register Identity</CardTitle>
              <CardDescription className="text-base mt-1 text-gray-600">
                Register your wallet address in the global Identity Registry. This proves you control this wallet on-chain.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pl-16 pt-2">
            {hasIdentity ? (
              <p className="text-sm font-medium text-green-700 flex items-center gap-2">
                Identity registered successfully <CheckCircle2 className="w-4 h-4" />
              </p>
            ) : (
              <Button 
                onClick={handleCreateIdentity} 
                disabled={currentStep !== 1 || txState !== 'IDLE'}
                className="bg-green-700 hover:bg-green-800 text-white"
              >
                Sign Identity Transaction <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Connecting Line */}
        <div className="absolute left-9 top-24 bottom-24 w-0.5 bg-gray-200 -z-10 hidden sm:block" />

        {/* Step 2 */}
        <Card className={`border-2 transition-all duration-300 ${currentStep === 2 ? 'border-green-600 shadow-md ring-4 ring-green-50' : 'border-gray-200 opacity-60'}`}>
          <CardHeader className="flex flex-row items-start gap-4 pb-2">
            <div className={`p-3 rounded-full ${hasDID ? 'bg-green-100 text-green-700' : currentStep === 2 ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
              {hasDID ? <CheckCircle2 className="w-6 h-6" /> : <Fingerprint className="w-6 h-6" />}
            </div>
            <div className="flex-1">
              <CardTitle className="text-xl">Step 2: Create DID</CardTitle>
              <CardDescription className="text-base mt-1 text-gray-600">
                Generate your W3C Decentralized Identifier (did:ethr). This creates your globally verifiable public profile.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pl-16 pt-2">
            {hasDID ? (
              <p className="text-sm font-medium text-green-700 flex items-center gap-2">
                DID created successfully <CheckCircle2 className="w-4 h-4" />
              </p>
            ) : (
              <Button 
                onClick={handleCreateDID} 
                disabled={currentStep !== 2 || txState !== 'IDLE'}
                className="bg-green-700 hover:bg-green-800 text-white"
              >
                Sign DID Transaction <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      <TransactionModal 
        isOpen={txState !== 'IDLE'} 
        state={txState} 
        details={txDetails} 
        onClose={reset} 
        title={currentStep === 1 ? "Registering Identity" : "Creating DID"}
      />
    </div>
  );
}
