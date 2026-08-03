'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { UserCircle, Shield, AlertTriangle, Fingerprint, Activity, XCircle, PowerOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAccount } from 'wagmi';
import { useIdentity } from '@/hooks/useIdentity';
import { useDID } from '@/hooks/useDID';
import { useTransaction } from '@/hooks/useTransaction';
import { TransactionModal } from '@/components/TransactionModal';

export default function IdentityPage() {
  const { address, isConnected } = useAccount();
  const { status } = useIdentity(address);
  const { didDoc, didString, isActive: didActive, deactivateDID, refresh: refreshDid } = useDID(address);
  const { txState, txDetails, executeTx, reset } = useTransaction();
  
  const statusLabels = ["NONE", "REGISTERED", "ACTIVE", "SUSPENDED", "REVOKED"];
  
  const handleDeactivate = async () => {
    if (confirm("Are you sure you want to permanently deactivate your DID? This action cannot be undone.")) {
      await executeTx(deactivateDID(), async () => {
        await refreshDid();
      });
    }
  };
  
  if (!isConnected) return null;

  return (
    <div className="container mx-auto py-10 px-8 flex flex-col items-center">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-4xl flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-2">
          <h1 className="text-4xl font-bold tracking-tight text-gray-900">Identity Center</h1>
          <p className="text-gray-500 text-lg">Manage your Decentralized Identifier and view your global registry status.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Base Identity Card */}
          <Card className="bg-white border border-gray-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <UserCircle className="h-5 w-5 text-green-700" /> Wallet Identity
              </CardTitle>
              <CardDescription className="text-gray-500">Your core on-chain identity record.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm text-gray-500 font-medium">Wallet Address</span>
                <span className="font-mono text-sm bg-gray-50 p-2 rounded-md border border-gray-100 break-all text-gray-700">
                  {address}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm text-gray-500 font-medium">Registry Status</span>
                <div className="flex items-center gap-2">
                  {status >= 2 ? (
                    <span className="flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-semibold">
                      <Shield className="w-4 h-4" /> {statusLabels[status]}
                    </span>
                  ) : status === 0 ? (
                    <span className="flex items-center gap-1.5 px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-sm font-semibold">
                      <AlertTriangle className="w-4 h-4" /> NOT REGISTERED
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-sm font-semibold">
                      <AlertTriangle className="w-4 h-4" /> {statusLabels[status]}
                    </span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* DID Card */}
          <Card className="bg-white border border-gray-200 shadow-sm relative overflow-hidden">
            {/* Background design */}
            <div className="absolute -right-12 -top-12 opacity-5 pointer-events-none">
              <Fingerprint className="w-48 h-48" />
            </div>
            
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <Fingerprint className="h-5 w-5 text-blue-700" /> Decentralized Identifier (DID)
              </CardTitle>
              <CardDescription className="text-gray-500">Your public W3C identifier for credentials.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {didDoc ? (
                <>
                  <div className="flex flex-col gap-1">
                    <span className="text-sm text-gray-500 font-medium">DID String</span>
                    <span className="font-mono text-sm bg-blue-50 text-blue-800 p-2 rounded-md border border-blue-100 break-all shadow-inner font-semibold">
                      {didString}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-sm text-gray-500 font-medium">Resolution Status</span>
                    <div className="flex items-center gap-2 mt-1">
                      {didDoc.deactivated ? (
                        <span className="flex items-center gap-1.5 text-red-600 text-sm font-medium">
                          <XCircle className="w-4 h-4" /> Deactivated
                        </span>
                      ) : didActive ? (
                        <span className="flex items-center gap-1.5 text-green-600 text-sm font-medium">
                          <Activity className="w-4 h-4" /> Active & Resolving
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-amber-600 text-sm font-medium">
                          <AlertTriangle className="w-4 h-4" /> Inactive (Identity Suspended/Revoked)
                        </span>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-6 bg-gray-50 rounded-xl border border-gray-100 text-center flex flex-col items-center">
                  <Fingerprint className="w-10 h-10 text-gray-400 mb-2" />
                  <p className="text-gray-500 text-sm font-medium">No DID Registered</p>
                </div>
              )}
            </CardContent>
            {didDoc && !didDoc.deactivated && (
              <CardFooter className="bg-gray-50/80 border-t border-gray-100 p-4">
                <Button 
                  variant="destructive" 
                  size="sm" 
                  onClick={handleDeactivate}
                  disabled={txState !== 'IDLE'}
                  className="w-full sm:w-auto"
                >
                  <PowerOff className="w-4 h-4 mr-2" /> Deactivate DID
                </Button>
              </CardFooter>
            )}
          </Card>
        </div>
        
        <TransactionModal 
          isOpen={txState !== 'IDLE'} 
          state={txState} 
          details={txDetails} 
          onClose={reset} 
          title="Deactivating DID"
        />
      </motion.div>
    </div>
  );
}
