/**
 * IPFS Upload Utilities for Frontend
 * Handles document uploads to IPFS via Pinata
 */

const PINATA_API_KEY = import.meta.env.VITE_PINATA_API_KEY || "";
const PINATA_API_SECRET = import.meta.env.VITE_PINATA_API_SECRET || "";
const PINATA_JWT = import.meta.env.VITE_PINATA_JWT || "";

// Alternative: Use mock CIDs for development
const USE_MOCK_IPFS = import.meta.env.VITE_USE_MOCK_IPFS !== "false";

/**
 * Generate a deterministic mock CID based on content
 * Useful for development/testing without actual IPFS
 */
function generateMockCID(content) {
  // Create a simple hash-like string that starts with Qm to mimic IPFS CID
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  const hashHex = Math.abs(hash).toString(16).padStart(8, '0');
  const timestamp = Date.now().toString(16);
  const mockCID = `Qm${hashHex}${timestamp}${'abcdefghijklmnopqrstuvwxyz'.repeat(2)}`.slice(0, 46);
  
  console.log(`[IPFS] Generated mock CID: ${mockCID}`);
  return mockCID;
}

/**
 * Upload file/document to IPFS via Pinata
 * @param {File|Blob} file - File to upload
 * @param {string} fileName - Name for the file
 * @returns {Promise<{cid: string, hash: string, mocked: boolean}>}
 */
export async function uploadToIPFS(file, fileName) {
  try {
    if (!file) {
      throw new Error("No file provided");
    }

    // For development, use mock CID
    if (USE_MOCK_IPFS) {
      const content = await file.text().catch(() => `${fileName}-${Date.now()}`);
      return {
        cid: generateMockCID(content),
        hash: generateMockCID(content),
        mocked: true,
      };
    }

    // Use Pinata API for real upload
    if (!PINATA_JWT && !PINATA_API_KEY) {
      throw new Error(
        "IPFS credentials not configured. Set VITE_PINATA_JWT or use VITE_USE_MOCK_IPFS=true"
      );
    }

    const formData = new FormData();
    formData.append("file", file);

    const metadata = JSON.stringify({
      name: fileName,
      keyvalues: {
        uploadedAt: new Date().toISOString(),
        uploadedBy: "did-frontend",
      },
    });
    formData.append("pinataMetadata", metadata);

    const options = JSON.stringify({
      cidVersion: 0,
    });
    formData.append("pinataOptions", options);

    const headers = PINATA_JWT
      ? { Authorization: `Bearer ${PINATA_JWT}` }
      : {
          pinata_api_key: PINATA_API_KEY,
          pinata_secret_api_key: PINATA_API_SECRET,
        };

    const response = await fetch(
      "https://api.pinata.cloud/pinning/pinFileToIPFS",
      {
        method: "POST",
        headers,
        body: formData,
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Pinata upload failed: ${error}`);
    }

    const data = await response.json();

    return {
      cid: data.IpfsHash,
      hash: data.IpfsHash,
      mocked: false,
    };
  } catch (error) {
    console.error("IPFS upload error:", error);
    throw error;
  }
}

/**
 * Upload JSON data to IPFS
 * @param {object} jsonData - Object to upload
 * @param {string} fileName - Name for the file
 * @returns {Promise<{cid: string, mocked: boolean}>}
 */
export async function uploadJSONToIPFS(jsonData, fileName) {
  try {
    if (USE_MOCK_IPFS) {
      const content = JSON.stringify(jsonData);
      return {
        cid: generateMockCID(content),
        mocked: true,
      };
    }

    if (!PINATA_JWT && !PINATA_API_KEY) {
      throw new Error("IPFS credentials not configured");
    }

    const headers = PINATA_JWT
      ? { Authorization: `Bearer ${PINATA_JWT}` }
      : {
          pinata_api_key: PINATA_API_KEY,
          pinata_secret_api_key: PINATA_API_SECRET,
        };

    const payload = {
      pinataMetadata: {
        name: fileName,
        keyvalues: {
          uploadedAt: new Date().toISOString(),
          uploadedBy: "did-frontend",
        },
      },
      pinataContent: jsonData,
    };

    const response = await fetch(
      "https://api.pinata.cloud/pinning/pinJSONToIPFS",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Pinata upload failed: ${error}`);
    }

    const data = await response.json();

    return {
      cid: data.IpfsHash,
      mocked: false,
    };
  } catch (error) {
    console.error("IPFS JSON upload error:", error);
    throw error;
  }
}

/**
 * Upload identity document to IPFS
 * @param {object} identityData - Identity information
 * @returns {Promise<{cid: string, mocked: boolean}>}
 */
export async function uploadIdentityDocument(identityData) {
  const doc = {
    "@type": "IdentityDocument",
    version: "1.0",
    issuedAt: new Date().toISOString(),
    ...identityData,
  };

  return uploadJSONToIPFS(
    doc,
    `IdentityDoc-${identityData.name || "user"}`
  );
}

/**
 * Upload DID document to IPFS
 * @param {object} didData - DID document data
 * @returns {Promise<{cid: string, mocked: boolean}>}
 */
export async function uploadDIDDocument(didData) {
  const subject = didData.subject || "0x0000000000000000000000000000000000000000";
  const doc = {
    "@context": "https://www.w3.org/ns/did/v1",
    id: `did:ethr:${subject.toLowerCase()}`,
    authentication: [
      {
        id: `did:ethr:${subject.toLowerCase()}#keys-1`,
        type: "EcdsaSecp256k1VerificationKey2019",
        controller: `did:ethr:${subject.toLowerCase()}`,
        publicKeyHex: didData.publicKeyHex || "0x(set-your-public-key-hex)",
      },
    ],
    service: didData.serviceEndpoint
      ? [
          {
            id: `did:ethr:${subject.toLowerCase()}#identity`,
            type: "IdentityService",
            serviceEndpoint: didData.serviceEndpoint,
          },
        ]
      : [],
    created: new Date().toISOString(),
  };

  return uploadJSONToIPFS(doc, `DIDDoc-${subject.slice(0, 8)}`);
}

/**
 * Upload credential to IPFS
 * @param {object} credentialData - Credential information
 * @returns {Promise<{cid: string, mocked: boolean}>}
 */
export async function uploadCredential(credentialData) {
  const issuer = credentialData.issuer || "0x0000000000000000000000000000000000000000";
  const subject = credentialData.subject || "0x0000000000000000000000000000000000000000";
  const type = credentialData.type || "VerifiableCredential";

  const vc = {
    "@context": [
      "https://www.w3.org/2018/credentials/v1",
      "https://www.w3.org/2018/credentials/examples/v1",
    ],
    type: ["VerifiableCredential", type],
    issuer: `did:ethr:${issuer.toLowerCase()}`,
    issuanceDate: new Date(
      (credentialData.issuedAt || Math.floor(Date.now() / 1000)) * 1000
    ).toISOString(),
    expirationDate: credentialData.expiresAt
      ? new Date(credentialData.expiresAt * 1000).toISOString()
      : undefined,
    credentialSubject: {
      id: `did:ethr:${subject.toLowerCase()}`,
      ...credentialData.data,
    },
  };

  return uploadJSONToIPFS(vc, `VC-${type}-${subject.slice(0, 8)}`);
}

/**
 * Get IPFS gateway URL for a CID
 */
export function getIPFSGatewayURL(cid) {
  if (!cid) return "";
  return `https://gateway.pinata.cloud/ipfs/${cid}`;
}

/**
 * Get IPFS preview URL
 */
export function getIPFSPreviewURL(cid) {
  if (!cid) return "";
  return `https://ipfs.io/ipfs/${cid}`;
}
