'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { FileSearch, CheckCircle, ExternalLink, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAccount } from 'wagmi';
import { vaultDb, VaultDocument } from '@/lib/vaultDb';
import { useRouter } from 'next/navigation';

export default function ReviewQueuePage() {
  const { isConnected } = useAccount();
  const [documents, setDocuments] = React.useState<VaultDocument[]>([]);
  const router = useRouter();

  React.useEffect(() => {
    const fetchDocs = async () => {
      try {
        const docs = await vaultDb.getAllDocuments();
        // For the queue, we only want documents that haven't been verified yet (using our simple local status)
        // In a real app, the issuer would query an off-chain DB for pending verification requests.
        setDocuments(docs.filter(d => d.status !== 'VERIFIED' as any)); 
      } catch (e) {
        console.error("Failed to load documents", e);
      }
    };
    if (isConnected) void fetchDocs();
  }, [isConnected]);

  if (!isConnected) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Review Queue</h1>
          <p className="text-gray-500">Examine uploaded documents and IPFS CIDs before issuing credentials.</p>
        </div>

        <Card className="bg-white border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900">
              <FileSearch className="h-5 w-5 text-indigo-700" /> Pending Documents
            </CardTitle>
            <CardDescription className="text-gray-500">
              Documents uploaded by users to IPFS. Compare the SHA-256 hash before approving.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {documents.length === 0 ? (
              <div className="min-h-[200px] flex flex-col items-center justify-center p-10 bg-gray-50 border border-dashed border-gray-200 rounded-xl">
                <CheckCircle className="h-12 w-12 text-gray-300 mb-4" />
                <h3 className="text-lg font-bold text-gray-700">Queue is empty</h3>
                <p className="text-gray-400 mt-1 text-sm text-center">There are no pending documents to review.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="px-4 py-3 font-medium">Document Name</th>
                      <th className="px-4 py-3 font-medium">Subject Wallet</th>
                      <th className="px-4 py-3 font-medium">IPFS CID</th>
                      <th className="px-4 py-3 font-medium">SHA-256 Hash</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map((doc) => (
                      <tr key={doc.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {doc.name}
                          <div className="text-[10px] text-gray-400 uppercase mt-0.5">{new Date(doc.uploadedAt).toLocaleDateString()}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded text-gray-600">
                            {doc.walletAddress.substring(0,6)}...{doc.walletAddress.substring(38)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs text-blue-600 hover:underline cursor-pointer truncate max-w-[120px] block" title={doc.cid}>
                            {doc.cid}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs text-gray-500 truncate max-w-[100px] block" title={doc.sha256}>
                            {doc.sha256}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="text-gray-600 h-8"
                            onClick={() => window.open(`https://gateway.pinata.cloud/ipfs/${doc.cid}`, '_blank')}
                          >
                            <ExternalLink className="w-3.5 h-3.5 mr-1.5" /> View
                          </Button>
                          <Button 
                            size="sm" 
                            className="bg-indigo-600 hover:bg-indigo-700 text-white h-8"
                            onClick={() => router.push(`/issuer/issue?docId=${doc.id}`)}
                          >
                            <ShieldCheck className="w-3.5 h-3.5 mr-1.5" /> Issue
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
