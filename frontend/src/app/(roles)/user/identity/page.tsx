'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  UserCircle,
  Shield,
  AlertTriangle,
  Fingerprint,
  Activity,
  XCircle,
  PowerOff,
  Copy,
  Check,
} from 'lucide-react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';

import { Button } from '@/components/ui/button';
import { useAccount } from 'wagmi';
import { useIdentity } from '@/hooks/useIdentity';
import { useDID } from '@/hooks/useDID';
import { useTransaction } from '@/hooks/useTransaction';
import { TransactionModal } from '@/components/TransactionModal';

export default function IdentityPage() {
  const { address, isConnected } = useAccount();

  const { status } = useIdentity(address);

  const {
    didDoc,
    didString,
    isActive: didActive,
    deactivateDID,
    refresh: refreshDid,
  } = useDID(address);

  const {
    txState,
    txDetails,
    executeTx,
    reset,
  } = useTransaction();

  const [copied, setCopied] = React.useState<'wallet' | 'did' | null>(null);

  const statusLabels = [
    "NONE",
    "REGISTERED",
    "ACTIVE",
    "SUSPENDED",
    "REVOKED",
  ];

  const maskText = (
    text: string,
    start = 8,
    end = 6
  ) => {
    if (!text) return '';

    if (text.length <= start + end) {
      return text;
    }

    return `${text.slice(0, start)}••••••••${text.slice(-end)}`;
  };

  const copyToClipboard = async (
    text: string,
    type: 'wallet' | 'did'
  ) => {
    try {
      await navigator.clipboard.writeText(text);

      setCopied(type);

      setTimeout(() => {
        setCopied(null);
      }, 2000);

    } catch (error) {
      console.error("Copy failed:", error);
    }
  };

  const handleDeactivate = async () => {
    if (
      confirm(
        "Are you sure you want to permanently deactivate your DID? This action cannot be undone."
      )
    ) {
      await executeTx(
        deactivateDID(),
        async () => {
          await refreshDid();
        }
      );
    }
  };

  if (!isConnected) return null;
  return (
  <div className="container mx-auto py-10 px-8 flex flex-col items-center">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-4xl flex flex-col gap-8"
    >

      <div className="flex flex-col items-start gap-2">
        <h1 className="text-4xl font-bold tracking-tight text-gray-900">
          Identity Center
        </h1>

        <p className="text-gray-500 text-lg">
          Manage your Decentralized Identifier and view your global registry status.
        </p>
      </div>


      <div className="grid gap-6 md:grid-cols-2">

        {/* Base Identity Card */}
        <Card className="bg-white border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900">
              <UserCircle className="h-5 w-5 text-green-700" />
              Wallet Identity
            </CardTitle>

            <CardDescription className="text-gray-500">
              Your core on-chain identity record.
            </CardDescription>
          </CardHeader>


          <CardContent className="space-y-4">

            <div className="flex flex-col gap-1">

              <span className="text-sm text-gray-500 font-medium">
                Wallet Address
              </span>


              <div className="flex items-center justify-between gap-2 bg-gray-50 p-2 rounded-md border border-gray-100">

                <span className="font-mono text-sm text-gray-700 break-all">
                  {address ? maskText(address) : "-"}
                </span>


                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={() =>
                    address && copyToClipboard(address, "wallet")
                  }
                >

                  {copied === "wallet" ? (
                    <Check className="w-4 h-4 text-green-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}

                </Button>

              </div>

            </div>



            <div className="flex flex-col gap-1">

              <span className="text-sm text-gray-500 font-medium">
                Registry Status
              </span>


              <div className="flex items-center gap-2">

                {status >= 2 ? (

                  <span className="flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-semibold">
                    <Shield className="w-4 h-4" />
                    {statusLabels[status]}
                  </span>

                ) : status === 0 ? (

                  <span className="flex items-center gap-1.5 px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-sm font-semibold">
                    <AlertTriangle className="w-4 h-4" />
                    NOT REGISTERED
                  </span>

                ) : (

                  <span className="flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-sm font-semibold">
                    <AlertTriangle className="w-4 h-4" />
                    {statusLabels[status]}
                  </span>

                )}

              </div>

            </div>


          </CardContent>
        </Card>
                {/* DID Card */}
        <Card className="bg-white border border-gray-200 shadow-sm relative overflow-hidden">

          <div className="absolute -right-12 -top-12 opacity-5 pointer-events-none">
            <Fingerprint className="w-48 w-48" />
          </div>


          <CardHeader>

            <CardTitle className="flex items-center gap-2 text-gray-900">
              <Fingerprint className="h-5 w-5 text-blue-700" />
              Decentralized Identifier (DID)
            </CardTitle>


            <CardDescription className="text-gray-500">
              Your public W3C identifier for credentials.
            </CardDescription>

          </CardHeader>



          <CardContent className="space-y-4">

            {didDoc ? (

              <>

                <div className="flex flex-col gap-1">

                  <span className="text-sm text-gray-500 font-medium">
                    DID String
                  </span>



                  <div className="flex items-center justify-between gap-2 bg-blue-50 border border-blue-100 rounded-md p-2">


                    <span className="font-mono text-sm font-semibold text-blue-800 break-all">
                      {didString ? maskText(didString, 14, 10) : "-"}
                    </span>



                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-blue-700 hover:bg-blue-100"
                      onClick={() =>
                        didString && copyToClipboard(didString, "did")
                      }
                    >

                      {copied === "did" ? (

                        <Check className="w-4 h-4 text-green-600" />

                      ) : (

                        <Copy className="w-4 h-4" />

                      )}

                    </Button>


                  </div>

                </div>



                <div className="flex flex-col gap-1">

                  <span className="text-sm text-gray-500 font-medium">
                    Resolution Status
                  </span>



                  <div className="flex items-center gap-2 mt-1">

                    {didDoc.deactivated ? (

                      <span className="flex items-center gap-1.5 text-red-600 text-sm font-medium">
                        <XCircle className="w-4 h-4" />
                        Deactivated
                      </span>


                    ) : didActive ? (


                      <span className="flex items-center gap-1.5 text-green-600 text-sm font-medium">
                        <Activity className="w-4 h-4" />
                        Active & Resolving
                      </span>


                    ) : (


                      <span className="flex items-center gap-1.5 text-amber-600 text-sm font-medium">
                        <AlertTriangle className="w-4 h-4" />
                        Inactive (Identity Suspended/Revoked)
                      </span>

                    )}

                  </div>


                </div>

              </>


            ) : (

              <div className="p-6 bg-gray-50 rounded-xl border border-gray-100 text-center flex flex-col items-center">

                <Fingerprint className="w-10 h-10 text-gray-400 mb-2" />

                <p className="text-gray-500 text-sm font-medium">
                  No DID Registered
                </p>

              </div>

            )}

          </CardContent>
                    {didDoc && !didDoc.deactivated && (
            <CardFooter className="bg-gray-50/80 border-t border-gray-100 p-4">

              <Button
                variant="destructive"
                size="sm"
                onClick={handleDeactivate}
                disabled={txState !== "IDLE"}
                className="w-full sm:w-auto"
              >

                <PowerOff className="w-4 h-4 mr-2" />

                Deactivate DID

              </Button>

            </CardFooter>
          )}

        </Card>

      </div>


      <TransactionModal
        isOpen={txState !== "IDLE"}
        state={txState}
        details={txDetails}
        onClose={reset}
        title="Deactivating DID"
      />


    </motion.div>
  </div>
);
}