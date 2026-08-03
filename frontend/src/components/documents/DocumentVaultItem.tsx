// TODO(PRODUCTION):
// - Replace NEXT_PUBLIC_PINATA_JWT with backend upload API.
// - Replace IndexedDB key storage with secure key management.
// - Add server-side malware scanning before upload.
// - Encrypt keys using wallet-derived secret.

'use client';

import * as React from 'react';
import { Copy, Download, FileText, CheckCircle2 } from 'lucide-react';
import { VaultDocument } from '@/lib/vaultDb';
import { IPFSService } from '@/services/ipfsService';

export function DocumentVaultItem({ doc }: { doc: VaultDocument }) {
  const [copied, setCopied] = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);

  const handleCopyCID = () => {
    navigator.clipboard.writeText(doc.cid);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadEncrypted = async () => {
    try {
      setDownloading(true);
      const buffer = await IPFSService.downloadFromIPFS(doc.cid);
      
      const blob = new Blob([buffer], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.name}.enc`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Download failed:", e);
      alert("Failed to download encrypted file.");
    } finally {
      setDownloading(false);
    }
  };

  const formattedDate = new Date(doc.uploadedAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  return (
    <div className="bg-white border border-gray-200 shadow-sm rounded-xl overflow-hidden hover:shadow-md transition-shadow flex flex-col">
      <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-100 rounded-lg">
            <FileText className="h-5 w-5 text-blue-700" />
          </div>
          <div>
            <h4 className="font-semibold text-gray-900 truncate max-w-[200px]">{doc.name}</h4>
            <p className="text-xs text-gray-500">{(doc.size / 1024 / 1024).toFixed(2)} MB</p>
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 px-2 py-1 rounded-full">
          <CheckCircle2 className="w-3 h-3" /> Encrypted
        </div>
      </div>

      <div className="p-4 space-y-3 flex-1">
        <div>
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1">IPFS CID</p>
          <div className="font-mono text-xs text-gray-700 bg-gray-50 p-2 rounded border border-gray-100 truncate">
            {doc.cid}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1">SHA-256 Hash</p>
          <div className="font-mono text-xs text-gray-700 bg-gray-50 p-2 rounded border border-gray-100 truncate" title={doc.sha256}>
            {doc.sha256.substring(0, 16)}...{doc.sha256.substring(doc.sha256.length - 16)}
          </div>
        </div>
        <div className="flex justify-between items-end">
          <div>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1">Uploaded</p>
            <p className="text-sm font-medium text-gray-800">{formattedDate}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1">Status</p>
            <p className="text-sm font-medium text-blue-600">Stored on IPFS</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 divide-x divide-gray-100 border-t border-gray-100 bg-gray-50">
        <button 
          onClick={handleCopyCID}
          className="p-3 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors flex items-center justify-center gap-2"
        >
          {copied ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
          {copied ? "Copied!" : "Copy CID"}
        </button>
        <button 
          onClick={handleDownloadEncrypted}
          disabled={downloading}
          className="p-3 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" />
          {downloading ? "Downloading..." : "Download Encrypted"}
        </button>
      </div>
    </div>
  );
}
