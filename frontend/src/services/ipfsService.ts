// TODO(PRODUCTION):
// - Replace NEXT_PUBLIC_PINATA_JWT with backend upload API.
// - Replace IndexedDB key storage with secure key management.
// - Add server-side malware scanning before upload.
// - Encrypt keys using wallet-derived secret.

export class IPFSService {
  private static getJwt(): string {
    const jwt = process.env.NEXT_PUBLIC_PINATA_JWT;
    if (!jwt) throw new Error("NEXT_PUBLIC_PINATA_JWT is not set.");
    return jwt;
  }

  private static getGatewayUrl(): string {
    const url = process.env.NEXT_PUBLIC_PINATA_GATEWAY_URL || "https://gateway.pinata.cloud";
    return url;
  }

  /**
   * Upload an encrypted document payload (Blob/ArrayBuffer) to Pinata.
   */
  static async uploadEncryptedDocument(encryptedFileBuffer: ArrayBuffer, filename: string): Promise<string> {
    const jwt = this.getJwt();
    const blob = new Blob([encryptedFileBuffer]);
    const formData = new FormData();
    formData.append('file', blob, `${filename}.enc`);

    // Pinata specific metadata
    const pinataMetadata = JSON.stringify({
      name: `${filename}.enc`,
      keyvalues: {
        type: 'EncryptedDocumentVaultItem'
      }
    });
    formData.append('pinataMetadata', pinataMetadata);

    const pinataOptions = JSON.stringify({
      cidVersion: 0,
    });
    formData.append('pinataOptions', pinataOptions);

    const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${jwt}`,
      },
      body: formData,
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`IPFS Upload failed: ${res.statusText} - ${errorText}`);
    }

    const data = await res.json();
    return data.IpfsHash; // The CID
  }

  /**
   * Download a file from IPFS using the configured gateway.
   */
  static async downloadFromIPFS(cid: string): Promise<ArrayBuffer> {
    const gateway = this.getGatewayUrl();
    const url = `${gateway}/ipfs/${cid}`;

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to fetch CID from IPFS: ${res.statusText}`);
    }

    return await res.arrayBuffer();
  }
}
