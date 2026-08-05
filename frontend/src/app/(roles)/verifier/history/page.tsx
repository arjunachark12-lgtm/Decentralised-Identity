'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { History, ShieldCheck, Box, Hash, ExternalLink, ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useAccount } from 'wagmi';
import { vaultDb, VerificationRecord } from '@/lib/vaultDb';

export default function VerifierHistoryPage() {
  const { address, isConnected } = useAccount();
  const [verifications, setVerifications] = React.useState<VerificationRecord[]>([]);

  const maskValue = (value: string | number, start = 6, end = 4) => {
    const str = value.toString();
    if (str.length <= start + end) return str;
    return `${str.substring(0, start)}...${str.substring(str.length - end)}`;
  };

  React.useEffect(() => {
    const fetchHistory = async () => {
      if (address) {
        try {
          const records = await vaultDb.getVerificationsByVerifier(address);
          setVerifications(records.sort((a, b) => b.timestamp - a.timestamp));
        } catch (e) {
          console.error("Failed to load history", e);
        }
      }
    };
    fetchHistory();
  }, [address]);

  if (!isConnected) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Verification History</h1>
          <p className="text-gray-500">Audit log of all Zero-Knowledge Proofs verified by this node.</p>
        </div>

        <Card className="bg-white border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900">
              <History className="h-5 w-5 text-emerald-700" /> On-Chain Audit Trail
            </CardTitle>
            <CardDescription className="text-gray-500">
              A cryptographic record of successful verifications, securely anchored with transaction and block data.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {verifications.length === 0 ? (
              <div className="min-h-[250px] flex flex-col items-center justify-center p-10 bg-gray-50 border border-dashed border-gray-200 rounded-xl">
                <ShieldAlert className="h-12 w-12 text-gray-300 mb-4" />
                <h3 className="text-lg font-bold text-gray-700">No verification history</h3>
                <p className="text-gray-400 mt-1 text-sm text-center">You haven't verified any credentials yet.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {verifications.map((record) => (
                  <div key={record.id} className="flex flex-col md:flex-row md:items-center justify-between p-5 rounded-xl border border-emerald-100 bg-emerald-50/30 hover:bg-emerald-50/50 transition-colors gap-4">
                    
                    <div className="flex gap-4">
                      <div className="mt-1 shrink-0">
                        <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center border border-emerald-200">
                          <ShieldCheck className="w-5 h-5 text-emerald-600" />
                        </div>
                      </div>
                      
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-gray-900">Valid ZK Proof</h4>

                        <p className="text-sm text-gray-500">
                          Credential ID: <span className="font-mono text-xs bg-gray-200/60 px-1.5 py-0.5 rounded text-gray-700">
                            {maskValue(record.credentialId)}
                          </span>
                        </p>
                        
                        <div className="flex flex-wrap items-center gap-4 pt-1">
                          {record.blockNumber && (
                            <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-100/50 px-2 py-1 rounded-md border border-emerald-200/50">
                              <Box className="w-3.5 h-3.5" /> Block {maskValue(record.blockNumber)}
                            </div>
                          )}

                          {record.txHash && (
                            <div className="flex items-center gap-1.5 text-xs text-gray-600">
                              <Hash className="w-3.5 h-3.5" /> 
                              {maskValue(record.txHash, 10, 8)}
                              <a href="#" className="hover:text-blue-600 ml-1" title="View on block explorer">
                                <ExternalLink className="w-3 h-3 inline" />
                              </a>
                            </div>
                          )}
                        </div>

                      </div>
                    </div>

                    <div className="shrink-0 flex flex-col items-end gap-2">
                      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-600/20">
                        {record.status}
                      </span>
                      <span className="text-xs text-gray-400 font-medium">
                        {new Date(record.timestamp).toLocaleString()}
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