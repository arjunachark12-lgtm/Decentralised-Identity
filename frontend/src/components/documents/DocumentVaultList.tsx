'use client';

import * as React from 'react';
import { FileSearch } from 'lucide-react';
import { VaultDocument } from '@/lib/vaultDb';
import { DocumentVaultItem } from './DocumentVaultItem';

export function DocumentVaultList({ documents }: { documents: VaultDocument[] }) {
  if (documents.length === 0) {
    return (
      <div className="h-full min-h-[300px] flex flex-col items-center justify-center p-10 bg-gray-50 border border-gray-100 rounded-xl">
        <FileSearch className="h-12 w-12 text-gray-300 mb-4" />
        <h3 className="text-xl font-bold text-gray-700">Vault is empty</h3>
        <p className="text-gray-400 mt-2 text-center max-w-sm">
          You haven't uploaded any documents yet. Use the upload card to securely encrypt and store your first document on IPFS.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {documents.map(doc => (
        <DocumentVaultItem key={doc.id} doc={doc} />
      ))}
    </div>
  );
}
