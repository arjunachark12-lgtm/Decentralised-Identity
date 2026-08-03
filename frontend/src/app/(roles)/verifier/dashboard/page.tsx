'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { useAccount } from 'wagmi';
import { ShieldCheck, Activity, Users, Clock, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { vaultDb, VerificationRecord } from '@/lib/vaultDb';

export default function VerifierDashboardPage() {
  const { address, isConnected, chain } = useAccount();
  const [verifications, setVerifications] = React.useState<VerificationRecord[]>([]);

  React.useEffect(() => {
    const loadStats = async () => {
      if (address) {
        try {
          const records = await vaultDb.getVerificationsByVerifier(address);
          setVerifications(records.sort((a, b) => b.timestamp - a.timestamp));
        } catch (e) {
          console.error("Failed to load verifications", e);
        }
      }
    };
    loadStats();
  }, [address]);

  if (!isConnected) return null;

  const successfulVerifications = verifications.filter(v => v.status === 'SUCCESS').length;
  const failedVerifications = verifications.filter(v => v.status === 'FAILED').length;

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Verifier Dashboard</h1>
          <p className="text-gray-500">Welcome back. You are connected as a Trusted Verifier node.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          
          <Card className="bg-white border border-emerald-100 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-emerald-50 rounded-lg">
                  <ShieldCheck className="h-6 w-6 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Total Verified</p>
                  <p className="text-2xl font-bold text-gray-900">{successfulVerifications}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-red-100 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-red-50 rounded-lg">
                  <AlertTriangle className="h-6 w-6 text-red-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Failed Proofs</p>
                  <p className="text-2xl font-bold text-gray-900">{failedVerifications}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-blue-100 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <Activity className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Active Network</p>
                  <p className="text-lg font-bold text-gray-900">{chain?.name || 'Unknown'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

        </div>

        <Card className="bg-white border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-gray-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-gray-400" /> Recent Activity
            </CardTitle>
            <CardDescription className="text-gray-500">
              Your latest on-chain credential verifications.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {verifications.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-500">
                No recent verifications found. Head to the "Verify Proof" tab to start.
              </div>
            ) : (
              <div className="space-y-4">
                {verifications.slice(0, 5).map((record) => (
                  <div key={record.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-100">
                    <div>
                      <p className="text-sm font-medium text-gray-900">Credential Verification</p>
                      <p className="text-xs text-gray-500 font-mono mt-1">ID: {record.credentialId}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-xs text-gray-400">{new Date(record.timestamp).toLocaleString()}</span>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        record.status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {record.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

      </motion.div>
    </div>
  );
}
