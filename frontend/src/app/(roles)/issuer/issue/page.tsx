'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { PenTool, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useSearchParams, useRouter } from 'next/navigation';
import { vaultDb, VaultDocument } from '@/lib/vaultDb';
import { useTransaction } from '@/hooks/useTransaction';
import { CredentialService } from '@/services/credentialService';
import { useEthersSigner } from '@/lib/ethers';
import { TransactionModal } from '@/components/TransactionModal';

// Schema hash is now editable to match the Admin portal setup
export default function IssueCredentialPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const docId = searchParams.get('docId');
  const [document, setDocument] = React.useState<VaultDocument | null>(null);
  
  const { provider } = useEthersSigner() || {};
  const { txState, txDetails, executeTx, reset: resetTx } = useTransaction();

  // Form states
  const [subject, setSubject] = React.useState('');
  const [cid, setCid] = React.useState('');
  const [schemaHash, setSchemaHash] = React.useState('1');
  const [expirationDays, setExpirationDays] = React.useState('365');

  React.useEffect(() => {
    if (docId) {
      vaultDb.getDocument(docId).then(doc => {
        if (doc) {
          setDocument(doc);
          setSubject(doc.walletAddress);
          setCid(doc.cid);
        }
      });
    }
  }, [docId]);

  const handleIssue = async () => {
    if (!provider || !subject || !cid || !schemaHash) return;
    
    const service = new CredentialService(provider);
    
    const expirySecs = parseInt(expirationDays) * 24 * 60 * 60;
    const expirationDate = expirySecs > 0 ? BigInt(Math.floor(Date.now() / 1000) + expirySecs) : BigInt(0);

    const txPromise = service.issueCredential(subject, schemaHash, cid, expirationDate);
    
    await executeTx(txPromise, async (receipt) => {
      if (document) {
        await vaultDb.updateDocumentStatus(document.id, { status: 'VERIFIED' });
      }
    });
  };

  const handleTxSuccess = () => {
    router.push('/issuer/history');
  };

  const isPending = txState !== 'IDLE' && txState !== 'CONFIRMED' && txState !== 'FAILED';

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Issue Credential</h1>
          <p className="text-gray-500">Anchor an uploaded IPFS document on-chain as a verifiable credential.</p>
        </div>

        <Card className="bg-white border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900">
              <PenTool className="h-5 w-5 text-indigo-700" /> Credential Issuance Wizard
            </CardTitle>
            <CardDescription className="text-gray-500">
              This will create a permanent on-chain record linking the subject's wallet to the document CID.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            
            {document && (
              <div className="flex items-start gap-3 p-4 bg-indigo-50 border border-indigo-100 rounded-lg text-indigo-800 text-sm w-full">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <p>
                  <strong>Pre-filled from Review Queue:</strong> Issuing for document <strong>{document.name}</strong> uploaded on {new Date(document.uploadedAt).toLocaleDateString()}.
                </p>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject Wallet Address</label>
                <input 
                  type="text" 
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="0x..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Document IPFS CID</label>
                <input 
                  type="text" 
                  value={cid}
                  onChange={(e) => setCid(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Qm..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Schema Hash</label>
                <input 
                  type="text" 
                  value={schemaHash}
                  onChange={(e) => setSchemaHash(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Expiration</label>
                <select 
                  value={expirationDays}
                  onChange={(e) => setExpirationDays(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="0">Never Expires</option>
                  <option value="30">30 Days</option>
                  <option value="180">6 Months</option>
                  <option value="365">1 Year</option>
                  <option value="1825">5 Years</option>
                </select>
              </div>
            </div>

          </CardContent>
          <CardFooter className="bg-gray-50 border-t border-gray-100 p-6 flex justify-between items-center rounded-b-xl">
            <Button 
              variant="outline" 
              onClick={() => router.push('/issuer/manage')}
            >
              Cancel
            </Button>
            <Button 
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
              onClick={handleIssue}
              disabled={!subject || !cid || isPending}
            >
              {isPending ? 'Processing...' : 'Issue Credential'}
            </Button>
          </CardFooter>
        </Card>

      </motion.div>

      {(txState as string) !== 'IDLE' && (
        <TransactionModal
          isOpen={(txState as string) !== 'IDLE'}
          onClose={(txState as string) === 'CONFIRMED' || (txState as string) === 'FAILED' ? () => {
            if((txState as string) === 'CONFIRMED') handleTxSuccess();
            resetTx();
          } : () => {}}
          state={txState}
          details={txDetails}
          title="Issuing Credential"
        />
      )}

    </div>
  );
}
