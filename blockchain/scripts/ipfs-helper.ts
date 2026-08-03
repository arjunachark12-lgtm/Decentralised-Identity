/**
 * @file   ipfs-helper.ts
 * @notice Utilities for IPFS document uploads used by the identity system.
 *
 * Two modes (controlled by USE_PINATA env var):
 *
 *   • MOCK mode   (default / local dev):
 *     No network calls.  Returns a deterministic fake CID built from the
 *     SHA-256 hash of the content, which is good enough for unit and
 *     integration tests.  All offline.
 *
 *   • PINATA mode (set USE_PINATA=true in .env):
 *     Uploads JSON/file blobs to Pinata's IPFS pinning service.
 *     Requires PINATA_JWT in .env.  Production / staging only.
 *
 * Usage example (from a deployment / seed script):
 *
 *   import { uploadIdentityDocument, uploadDIDDocument, uploadCredential } from "./ipfs-helper";
 *
 *   const { cid } = await uploadIdentityDocument({
 *     name: "Alice Wonderland",
 *     email: "alice@example.com",
 *     dateOfBirth: "2000-01-15",
 *   });
 *   // → cid is the string you pass to IdentityRegistry.registerIdentity(cid)
 */

import { createHash } from "crypto";

// ──────────────────────────────────────────────────────────────────────────────
// Configuration
// ──────────────────────────────────────────────────────────────────────────────

const USE_PINATA = process.env["USE_PINATA"] === "true";
const PINATA_JWT = process.env["PINATA_JWT"];
const PINATA_PIN_URL = "https://api.pinata.cloud/pinning/pinJSONToIPFS";

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

export interface UploadResult {
  cid:      string;   // IPFS Content Identifier
  mocked:   boolean;  // true = mock CID, false = real Pinata CID
  url:      string;   // Gateway URL
  status:   string;   // Upload status
}

export interface IdentityDocumentPayload {
  name:         string;
  email:        string;
  dateOfBirth?: string;
  nationality?: string;
  [key: string]: unknown;
}

export interface DIDDocumentPayload {
  subject:        string;   // Ethereum address
  publicKeyHex?:  string;
  serviceEndpoint?: string;
  [key: string]: unknown;
}

export interface CredentialPayload {
  issuer:         string;   // Ethereum address
  subject:        string;   // Ethereum address
  type:           string;   // human-readable type e.g. "EducationCredential"
  credentialData: Record<string, unknown>;
  issuedAt:       number;   // Unix timestamp (seconds)
  expiresAt?:     number;
}

// ──────────────────────────────────────────────────────────────────────────────
// Internal helpers
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Build a deterministic mock CID by base58-encoding a synthetic multihash.
 * Format mirrors a real IPFS v0 CID (starts with Qm) for easy recognition.
 */
function mockCID(content: string): string {
  const sha256 = createHash("sha256").update(content, "utf8").digest();
  // Prepend SHA-256 multihash prefix (0x1220) then base58-encode
  const prefixed = Buffer.concat([Buffer.from([0x12, 0x20]), sha256]);
  return "Qm" + base58Encode(prefixed).slice(0, 44);
}

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58Encode(buf: Buffer): string {
  let n = BigInt("0x" + buf.toString("hex"));
  let result = "";
  const base = BigInt(58);
  while (n > 0n) {
    result = BASE58_ALPHABET[Number(n % base)]! + result;
    n = n / base;
  }
  // Leading zeros
  for (const byte of buf) {
    if (byte !== 0) break;
    result = "1" + result;
  }
  return result;
}

/**
 * Upload JSON to Pinata.  Throws if PINATA_JWT is not set.
 */
async function pinataUpload(
  name: string,
  body: Record<string, unknown>
): Promise<string> {
  if (!PINATA_JWT) {
    throw new Error(
      "[ipfs-helper] PINATA_JWT is not set in .env. " +
      "Either set USE_PINATA=false (mock) or provide a valid JWT."
    );
  }

  const payload = {
    pinataMetadata: { name },
    pinataContent:  body,
  };

  const res = await fetch(PINATA_PIN_URL, {
    method:  "POST",
    headers: {
      "Content-Type":  "application/json",
      "Authorization": `Bearer ${PINATA_JWT}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`[ipfs-helper] Pinata upload failed (${res.status}): ${text}`);
  }

  const json = (await res.json()) as { IpfsHash: string };
  return json.IpfsHash;
}

// ──────────────────────────────────────────────────────────────────────────────
// Public API
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Upload an identity document payload to IPFS and return the CID.
 *
 * The CID is intended to be passed to:
 *   IdentityRegistry.registerIdentity(cid)
 *   IdentityRegistry.updateIdentity(cid)
 *
 * @example
 *   const { cid } = await uploadIdentityDocument({ name: "Alice", email: "a@b.com" });
 */
export async function uploadIdentityDocument(
  payload: IdentityDocumentPayload
): Promise<UploadResult> {
  const doc = {
    "@type":    "IdentityDocument",
    "version":  "1.0",
    "issuedAt": new Date().toISOString(),
    ...payload,
  };

  if (USE_PINATA) {
    const cid = await pinataUpload(`IdentityDoc-${payload.name}`, doc);
    const gw = process.env["PINATA_GATEWAY_URL"];
    const url = gw ? `https://${gw}/ipfs/${cid}` : `https://gateway.pinata.cloud/ipfs/${cid}`;
    return { cid, mocked: false, url, status: "success" };
  }

  const cid = mockCID(JSON.stringify(doc));
  console.log(`[ipfs-helper] MOCK — identity document CID: ${cid}`);
  return { cid, mocked: true, url: `mock://ipfs/${cid}`, status: "success" };
}

/**
 * Upload a W3C DID Document payload to IPFS and return the CID.
 *
 * The CID is intended to be passed to:
 *   DIDRegistry.createDID(cid)
 *   DIDRegistry.updateDIDDocument(subject, cid)
 *
 * @example
 *   const { cid } = await uploadDIDDocument({ subject: alice.address });
 */
export async function uploadDIDDocument(
  payload: DIDDocumentPayload
): Promise<UploadResult> {
  const doc = {
    "@context": "https://www.w3.org/ns/did/v1",
    "id":       `did:ethr:${payload.subject.toLowerCase()}`,
    "authentication": [
      {
        "id":         `did:ethr:${payload.subject.toLowerCase()}#keys-1`,
        "type":       "EcdsaSecp256k1VerificationKey2019",
        "controller": `did:ethr:${payload.subject.toLowerCase()}`,
        "publicKeyHex": payload.publicKeyHex ?? "0x(set-your-public-key-hex)",
      },
    ],
    "service": payload.serviceEndpoint
      ? [
          {
            "id":              `did:ethr:${payload.subject.toLowerCase()}#identity`,
            "type":            "IdentityService",
            "serviceEndpoint": payload.serviceEndpoint,
          },
        ]
      : [],
    "created": new Date().toISOString(),
  };

  if (USE_PINATA) {
    const cid = await pinataUpload(`DIDDoc-${payload.subject}`, doc);
    const gw = process.env["PINATA_GATEWAY_URL"];
    const url = gw ? `https://${gw}/ipfs/${cid}` : `https://gateway.pinata.cloud/ipfs/${cid}`;
    return { cid, mocked: false, url, status: "success" };
  }

  const cid = mockCID(JSON.stringify(doc));
  console.log(`[ipfs-helper] MOCK — DID document CID: ${cid}`);
  return { cid, mocked: true, url: `mock://ipfs/${cid}`, status: "success" };
}

/**
 * Upload a W3C Verifiable Credential JSON payload to IPFS and return the CID.
 *
 * The CID is intended to be passed to:
 *   CredentialManager.issueCredential(subject, schemaHash, cid, expiresAt)
 *
 * The keccak256 hash of this CID will be stored on-chain as `credentialHash`.
 *
 * @example
 *   const { cid } = await uploadCredential({
 *     issuer: issuer.address,
 *     subject: alice.address,
 *     type: "EducationCredential",
 *     credentialData: { degree: "B.Sc Computer Science", university: "IIT Delhi" },
 *     issuedAt: Math.floor(Date.now() / 1000),
 *   });
 */
export async function uploadCredential(
  payload: CredentialPayload
): Promise<UploadResult> {
  const vc = {
    "@context": [
      "https://www.w3.org/2018/credentials/v1",
      "https://www.w3.org/2018/credentials/examples/v1",
    ],
    "type":             ["VerifiableCredential", payload.type],
    "issuer":           `did:ethr:${payload.issuer.toLowerCase()}`,
    "issuanceDate":     new Date(payload.issuedAt * 1000).toISOString(),
    "expirationDate":   payload.expiresAt
      ? new Date(payload.expiresAt * 1000).toISOString()
      : undefined,
    "credentialSubject": {
      "id": `did:ethr:${payload.subject.toLowerCase()}`,
      ...payload.credentialData,
    },
  };

  if (USE_PINATA) {
    const cid = await pinataUpload(
      `VC-${payload.type}-${payload.subject.slice(0, 8)}`,
      vc
    );
    const gw = process.env["PINATA_GATEWAY_URL"];
    const url = gw ? `https://${gw}/ipfs/${cid}` : `https://gateway.pinata.cloud/ipfs/${cid}`;
    return { cid, mocked: false, url, status: "success" };
  }

  const cid = mockCID(JSON.stringify(vc));
  console.log(`[ipfs-helper] MOCK — credential CID: ${cid}`);
  return { cid, mocked: true, url: `mock://ipfs/${cid}`, status: "success" };
}

/**
 * Compute the keccak256 of a CID string — same hash stored on-chain.
 * Requires ethers v6.
 *
 * Useful for off-chain verification:
 *   const onChainHash = credential.credentialHash;
 *   const offChainHash = hashCID(ipfsCid);
 *   assert(onChainHash === offChainHash, "Document has been tampered with!");
 */
export function hashCID(cid: string): string {
  // Lazy import of ethers so this module can be used without ethers in scope.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { keccak256, toUtf8Bytes } = require("ethers") as typeof import("ethers");
  return keccak256(toUtf8Bytes(cid));
}
