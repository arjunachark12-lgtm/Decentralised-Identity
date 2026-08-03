// TODO(PRODUCTION):
// - Replace NEXT_PUBLIC_PINATA_JWT with backend upload API.
// - Replace IndexedDB key storage with secure key management.
// - Add server-side malware scanning before upload.
// - Encrypt keys using wallet-derived secret.

import { openDB, DBSchema, IDBPDatabase } from 'idb';

export interface VaultDocument {
  id: string; // UUID
  name: string;
  type: string;
  size: number;
  cid: string;
  sha256: string;
  encryptionKeyBase64: string; // Stored here for testing Phase 4 only
  ivBase64: string;
  uploadedAt: number;
  walletAddress: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'VERIFIED';
}

export interface VerificationRecord {
  id: string;
  credentialId: string;
  verifierAddress: string;
  timestamp: number;
  status: 'SUCCESS' | 'FAILED';
  txHash?: string;
  blockNumber?: number;
}

interface VaultDBSchema extends DBSchema {
  documents: {
    key: string;
    value: VaultDocument;
    indexes: { 'by-wallet': string };
  };
  verifications: {
    key: string;
    value: VerificationRecord;
    indexes: { 'by-verifier': string };
  };
}

const DB_NAME = 'zkIdentityVault';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<VaultDBSchema>> | null = null;

if (typeof window !== 'undefined') {
  dbPromise = openDB<VaultDBSchema>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        const store = db.createObjectStore('documents', {
          keyPath: 'id',
        });
        store.createIndex('by-wallet', 'walletAddress');
      }
      if (oldVersion < 2) {
        const verStore = db.createObjectStore('verifications', { keyPath: 'id' });
        verStore.createIndex('by-verifier', 'verifierAddress');
      }
    },
  });
}

export const vaultDb = {
  async addDocument(doc: VaultDocument): Promise<string> {
    if (!dbPromise) throw new Error("IndexedDB not available");
    const db = await dbPromise;
    return await db.add('documents', doc);
  },

  async getDocumentsByWallet(walletAddress: string): Promise<VaultDocument[]> {
    if (!dbPromise) throw new Error("IndexedDB not available");
    const db = await dbPromise;
    const docs = await db.getAllFromIndex('documents', 'by-wallet', walletAddress);
    // Sort by uploadedAt descending
    return docs.sort((a, b) => b.uploadedAt - a.uploadedAt);
  },

  async getAllDocuments(): Promise<VaultDocument[]> {
    if (!dbPromise) throw new Error("IndexedDB not available");
    const db = await dbPromise;
    const docs = await db.getAll('documents');
    // Sort by uploadedAt descending
    return docs.sort((a, b) => b.uploadedAt - a.uploadedAt);
  },

  async getDocument(id: string): Promise<VaultDocument | undefined> {
    if (!dbPromise) throw new Error("IndexedDB not available");
    const db = await dbPromise;
    return await db.get('documents', id);
  },

  async updateDocumentStatus(id: string, updates: Partial<VaultDocument>): Promise<void> {
    if (!dbPromise) throw new Error("IndexedDB not available");
    const db = await dbPromise;
    const doc = await db.get('documents', id);
    if (doc) {
      await db.put('documents', { ...doc, ...updates });
    }
  },

  async deleteDocument(id: string): Promise<void> {
    if (!dbPromise) throw new Error("IndexedDB not available");
    const db = await dbPromise;
    await db.delete('documents', id);
  },

  async saveVerification(record: VerificationRecord): Promise<void> {
    if (!dbPromise) throw new Error("IndexedDB not available");
    const db = await dbPromise;
    await db.put('verifications', record);
  },

  async getVerificationsByVerifier(verifierAddress: string): Promise<VerificationRecord[]> {
    if (!dbPromise) throw new Error("IndexedDB not available");
    const db = await dbPromise;
    return await db.getAllFromIndex('verifications', 'by-verifier', verifierAddress);
  }
};
