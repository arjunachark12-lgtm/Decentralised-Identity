'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { History, CheckCircle2, ShieldCheck, Link2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useAccount } from 'wagmi';
import { vaultDb, VaultDocument } from '@/lib/vaultDb';

export default function IssuerHistoryPage() {
  const { isConnected, chain } = useAccount();
  const [issuedDocs, setIssuedDocs] = React.useState<VaultDocument[]>([]);

  React.useEffect(() => {
    const fetchHistory = async () => {
      try {
        const docs = await vaultDb.getAllDocuments();
        // Mocking history by showing documents that have been marked VERIFIED locally
        setIssuedDocs(docs.filter(d => d.status === 'VERIFIED' as any)); 
      } catch (e) {
        console.error("Failed to load history", e);
      }
    };
    if (isConnected) void fetchHistory();
  }, [isConnected]);

  if (!isConnected) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Issuance History</h1>
          <p className="text-gray-500">A log of all credentials you have issued to users.</p>
        </div>

        <Card className="bg-white border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900">
              <History className="h-5 w-5 text-indigo-700" /> Recent Activity
            </CardTitle>
            <CardDescription className="text-gray-500">
              Credentials anchored to {chain?.name || 'the blockchain'}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {issuedDocs.length === 0 ? (
              <div className="min-h-[200px] flex flex-col items-center justify-center p-10 bg-gray-50 border border-dashed border-gray-200 rounded-xl">
                <ShieldCheck className="h-12 w-12 text-gray-300 mb-4" />
                <h3 className="text-lg font-bold text-gray-700">No history yet</h3>
                <p className="text-gray-400 mt-1 text-sm text-center">You haven't issued any credentials recently.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {issuedDocs.map((doc) => (
                  <div key={doc.id} className="flex items-start justify-between p-4 rounded-xl border border-gray-100 bg-gray-50 hover:bg-gray-100/50 transition-colors">
                    
                    <div className="flex gap-4">
                      <div className="mt-1">
                        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center border border-green-200">
                          <CheckCircle2 className="w-5 h-5 text-green-600" />
                        </div>
                      </div>
                      
                      <div>
                        <h4 className="text-sm font-semibold text-gray-900">Credential Issued</h4>
                        <p className="text-sm text-gray-500 mt-1">
                          Document <span className="font-medium text-gray-700">{doc.name}</span> verified for subject{' '}
                          <span className="font-mono text-xs bg-gray-200 px-1.5 py-0.5 rounded text-gray-600">
                            {doc.walletAddress.substring(0,6)}...{doc.walletAddress.substring(38)}
                          </span>
                        </p>
                        <div className="flex items-center gap-4 mt-3">
                          <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <Link2 className="w-3.5 h-3.5" /> IPFS: {doc.cid.substring(0,8)}...
                          </div>
                          <div className="text-xs text-gray-400">
                            {new Date(doc.uploadedAt).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700 ring-1 ring-inset ring-green-600/20">
                        Anchored On-Chain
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
