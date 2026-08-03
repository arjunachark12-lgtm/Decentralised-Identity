'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { FolderLock, ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAccount } from 'wagmi';
import { vaultDb, VaultDocument } from '@/lib/vaultDb';
import { DocumentUploadCard } from '@/components/documents/DocumentUploadCard';
import { DocumentVaultList } from '@/components/documents/DocumentVaultList';
import { Loader2 } from 'lucide-react';

export default function DocumentVaultPage() {
  const { address, isConnected } = useAccount();
  const [documents, setDocuments] = React.useState<VaultDocument[]>([]);
  const [loading, setLoading] = React.useState(true);

  const fetchDocuments = React.useCallback(async () => {
    if (!address) return;
    try {
      setLoading(true);
      const docs = await vaultDb.getDocumentsByWallet(address);
      setDocuments(docs);
    } catch (e) {
      console.error("Failed to load documents:", e);
    } finally {
      setLoading(false);
    }
  }, [address]);

  React.useEffect(() => {
    if (isConnected && address) {
      void fetchDocuments();
    }
  }, [isConnected, address, fetchDocuments]);

  if (!isConnected) return null;

  return (
    <div className="container mx-auto py-10 px-8 flex flex-col items-center">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-6xl flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-2">
          <h1 className="text-4xl font-bold tracking-tight text-gray-900">Document Vault</h1>
          <p className="text-gray-500 text-lg">Securely upload and manage identity documents for verification.</p>
        </div>

        {/* Phase 4 Architecture Note */}
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-100 rounded-lg text-amber-800 text-sm w-full">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <p>
            <strong>Phase 4 Architecture:</strong> Documents uploaded here are encrypted locally with AES-GCM before being stored on Pinata IPFS. 
            The raw AES key and CID are saved locally in IndexedDB for demo purposes. 
            <strong> Issuance is NOT performed here.</strong>
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          
          {/* Upload Section */}
          <div className="md:col-span-1">
            <DocumentUploadCard onUploadSuccess={fetchDocuments} />
          </div>

          {/* Vault List */}
          <Card className="bg-white border border-gray-200 shadow-sm md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <FolderLock className="h-5 w-5 text-green-700" /> My Encrypted Vault
              </CardTitle>
              <CardDescription className="text-gray-500">Files stored permanently on the InterPlanetary File System.</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="min-h-[300px] flex justify-center items-center">
                  <Loader2 className="w-10 h-10 animate-spin text-green-600" />
                </div>
              ) : (
                <DocumentVaultList documents={documents} />
              )}
            </CardContent>
          </Card>

        </div>
      </motion.div>
    </div>
  );
}
