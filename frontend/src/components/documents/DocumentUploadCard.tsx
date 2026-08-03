// TODO(PRODUCTION):
// - Replace NEXT_PUBLIC_PINATA_JWT with backend upload API.
// - Replace IndexedDB key storage with secure key management.
// - Add server-side malware scanning before upload.
// - Encrypt keys using wallet-derived secret.

'use client';

import * as React from 'react';
import { UploadCloud, FolderLock, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAccount } from 'wagmi';
import { generateKey, exportKey, encryptFile, computeSHA256 } from '@/lib/encryption';
import { IPFSService } from '@/services/ipfsService';
import { vaultDb } from '@/lib/vaultDb';

export function DocumentUploadCard({ onUploadSuccess }: { onUploadSuccess: () => void }) {
  const { address } = useAccount();
  const [file, setFile] = React.useState<File | null>(null);
  const [status, setStatus] = React.useState<'IDLE' | 'ENCRYPTING' | 'UPLOADING' | 'SAVING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [errorMsg, setErrorMsg] = React.useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setStatus('IDLE');
      setErrorMsg('');
    }
  };

  const handleUpload = async () => {
    if (!file || !address) return;
    try {
      setStatus('ENCRYPTING');
      
      // 1. Generate key and encrypt
      const key = await generateKey();
      const exportedKey = await exportKey(key);
      const { ciphertext, iv } = await encryptFile(file, key);
      
      // 2. Compute SHA-256 of ciphertext
      const sha256 = await computeSHA256(ciphertext);

      // 3. Upload to IPFS
      setStatus('UPLOADING');
      const cid = await IPFSService.uploadEncryptedDocument(ciphertext, file.name);

      // 4. Save to IndexedDB
      setStatus('SAVING');
      const docId = crypto.randomUUID();
      await vaultDb.addDocument({
        id: docId,
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        cid,
        sha256,
        encryptionKeyBase64: exportedKey,
        ivBase64: iv,
        uploadedAt: Date.now(),
        walletAddress: address,
        status: 'SUCCESS'
      });

      setStatus('SUCCESS');
      setFile(null);
      setTimeout(() => {
        setStatus('IDLE');
        onUploadSuccess();
      }, 2000);

    } catch (e: any) {
      console.error("Upload error:", e);
      setStatus('ERROR');
      setErrorMsg(e.message || "Failed to upload document");
    }
  };

  return (
    <Card className="bg-white border border-gray-200 shadow-sm h-fit relative overflow-hidden">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-gray-900">
          <UploadCloud className="h-5 w-5 text-blue-600" /> Upload Document
        </CardTitle>
        <CardDescription className="text-gray-500">Encrypt and store securely on IPFS.</CardDescription>
      </CardHeader>
      
      <CardContent>
        {status === 'SUCCESS' ? (
          <div className="border-2 border-dashed border-green-200 rounded-xl p-8 flex flex-col items-center justify-center bg-green-50 text-center">
            <CheckCircle2 className="h-10 w-10 text-green-500 mb-3" />
            <h3 className="text-sm font-semibold text-green-700">Upload Complete!</h3>
            <p className="text-xs text-green-600 mt-1">Your document is encrypted and stored.</p>
          </div>
        ) : status === 'ERROR' ? (
          <div className="border-2 border-dashed border-red-200 rounded-xl p-8 flex flex-col items-center justify-center bg-red-50 text-center">
            <AlertTriangle className="h-10 w-10 text-red-500 mb-3" />
            <h3 className="text-sm font-semibold text-red-700">Upload Failed</h3>
            <p className="text-xs text-red-600 mt-1">{errorMsg}</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setStatus('IDLE')}>Try Again</Button>
          </div>
        ) : (
          <label className={`
            border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition-colors
            ${file ? 'border-blue-300 bg-blue-50' : 'border-gray-300 bg-gray-50 hover:bg-gray-100 cursor-pointer'}
            ${(status !== 'IDLE') ? 'opacity-70 pointer-events-none' : ''}
          `}>
            <input type="file" className="hidden" onChange={handleFileChange} disabled={status !== 'IDLE'} />
            
            {status !== 'IDLE' ? (
              <>
                <Loader2 className="h-10 w-10 text-blue-500 mb-3 animate-spin" />
                <h3 className="text-sm font-semibold text-blue-700">
                  {status === 'ENCRYPTING' && "Encrypting with AES-GCM..."}
                  {status === 'UPLOADING' && "Uploading to Pinata IPFS..."}
                  {status === 'SAVING' && "Saving to local vault..."}
                </h3>
              </>
            ) : file ? (
              <>
                <FolderLock className="h-10 w-10 text-blue-500 mb-3" />
                <h3 className="text-sm font-semibold text-gray-700 truncate w-full max-w-[200px]">{file.name}</h3>
                <p className="text-xs text-gray-500 mt-1 mb-2">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800">
                  Ready to Encrypt
                </span>
              </>
            ) : (
              <>
                <FolderLock className="h-10 w-10 text-gray-400 mb-3" />
                <h3 className="text-sm font-semibold text-gray-700">Click to Select File</h3>
                <p className="text-xs text-gray-500 mt-1 mb-2">Locally encrypted before IPFS upload</p>
              </>
            )}
          </label>
        )}
      </CardContent>
      
      <CardFooter>
        <Button 
          disabled={!file || status !== 'IDLE'} 
          onClick={handleUpload}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white transition-colors"
        >
          {status === 'IDLE' ? 'Encrypt & Upload' : 'Processing...'}
        </Button>
      </CardFooter>
    </Card>
  );
}
