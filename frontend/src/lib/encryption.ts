// TODO(PRODUCTION):
// - Replace NEXT_PUBLIC_PINATA_JWT with backend upload API.
// - Replace IndexedDB key storage with secure key management.
// - Add server-side malware scanning before upload.
// - Encrypt keys using wallet-derived secret.

/**
 * Utility for client-side AES-GCM encryption and hashing.
 */

// Generate a random AES-GCM key
export async function generateKey(): Promise<CryptoKey> {
  return await window.crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: 256,
    },
    true, // extractable so we can store it (for Phase 4 testing)
    ['encrypt', 'decrypt']
  );
}

// Export the key to a base64 string for storage
export async function exportKey(key: CryptoKey): Promise<string> {
  const exported = await window.crypto.subtle.exportKey('raw', key);
  const exportedArray = new Uint8Array(exported);
  return btoa(String.fromCharCode(...exportedArray));
}

// Import the key from a base64 string
export async function importKey(base64Key: string): Promise<CryptoKey> {
  const binaryString = atob(base64Key);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return await window.crypto.subtle.importKey(
    'raw',
    bytes.buffer,
    { name: 'AES-GCM' },
    true,
    ['encrypt', 'decrypt']
  );
}

// Encrypt a file (Blob -> ArrayBuffer) using AES-GCM
export async function encryptFile(file: Blob, key: CryptoKey): Promise<{ ciphertext: ArrayBuffer; iv: string }> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const fileBuffer = await file.arrayBuffer();
  
  const ciphertext = await window.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    fileBuffer
  );

  return {
    ciphertext,
    iv: btoa(String.fromCharCode(...iv)),
  };
}

// Decrypt ciphertext using AES-GCM
export async function decryptFile(ciphertext: ArrayBuffer, key: CryptoKey, base64Iv: string): Promise<ArrayBuffer> {
  const binaryString = atob(base64Iv);
  const iv = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    iv[i] = binaryString.charCodeAt(i);
  }

  return await window.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    ciphertext
  );
}

// Compute SHA-256 hash of an ArrayBuffer (for the encrypted file)
export async function computeSHA256(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
