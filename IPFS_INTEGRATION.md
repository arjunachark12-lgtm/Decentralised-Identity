# IPFS / Pinata Integration

The Decentralized Identity System uses [Pinata](https://pinata.cloud) to store
Verifiable Credential documents on IPFS. Only the `keccak256` hash of the IPFS CID
is written to the blockchain — the document itself stays off-chain.

---

## Upload Flow

```
User / Script
     │
     │  JSON credential payload
     ▼
ipfs-helper.ts  ──►  Pinata API  ──►  IPFS
                                       │
                               CID returned (e.g. QmXxx...)
                                       │
                    keccak256(CID) ◄───┘
                         │
                         ▼
          CredentialManager.issueCredential(
              subject, schemaHash, cid, expiresAt
          )
                         │
                         ▼
              On-chain: stores keccak256(cid)
              (raw document never touches the chain)
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in your values.
**Never commit `.env`.**

```env
PRIVATE_KEY=               # Deployer wallet private key
ALCHEMY_API_URL=           # Alchemy Sepolia RPC URL
ETHERSCAN_API_KEY=         # For contract verification (optional for IPFS)
PINATA_JWT=                # JWT from app.pinata.cloud → API Keys
PINATA_GATEWAY_URL=        # Dedicated gateway hostname, e.g. xxx.mypinata.cloud
USE_PINATA=true            # Set to true; false falls back to mock CID (offline)
```

### Getting a Pinata JWT

1. Go to [app.pinata.cloud/developers/api-keys](https://app.pinata.cloud/developers/api-keys)
2. Create a new key → enable **Admin** scope (or at minimum `pinJSONToIPFS`)
3. Copy the JWT into `PINATA_JWT=`

---

## Scripts

| Script | Purpose |
|--------|---------|
| `scripts/ipfs-helper.ts` | Core upload helper — `uploadCredential()`, `uploadIdentityDocument()`, `uploadDIDDocument()` |
| `scripts/check-roles.ts` | Pre-flight check: identity active, DID active, ISSUER\_ROLE held |
| `scripts/grant-issuer-role.ts` | Grants `ISSUER_ROLE` to the deployer wallet (requires `DEFAULT_ADMIN_ROLE`) |
| `scripts/test-ipfs-flow.ts` | End-to-end integration test (see below) |
| `config/deployedAddresses.ts` | Single source of truth for Sepolia contract addresses |

---

## How to Run the End-to-End Test

### Step 1 — Pre-flight check

```bash
npx hardhat run scripts/check-roles.ts --network sepolia
```

Expected output:

```
  Identity Active           ✓  YES
  DID Active                ✓  YES
  ISSUER_ROLE               ✓  YES
```

If `ISSUER_ROLE` is missing and your wallet holds `DEFAULT_ADMIN_ROLE`:

```bash
npx hardhat run scripts/grant-issuer-role.ts --network sepolia
```

### Step 2 — Run the integration test

```bash
npx hardhat run scripts/test-ipfs-flow.ts --network sepolia
```

The script will:

1. Connect to Sepolia via Alchemy
2. Auto-register identity and DID if not already done
3. Upload a `UniversityDegree` credential JSON to Pinata
4. Call `CredentialManager.issueCredential()` with the returned CID
5. Wait for on-chain confirmation and extract the Credential ID
6. Read the credential back from the chain and print all fields
7. Download the document from IPFS (with retry + fallback gateways)
8. Verify two hashes:
   - `keccak256(CID)` matches the `credentialHash` stored on-chain
   - `keccak256(downloadedRawText)` to confirm document content integrity

---

## Gateway Retry Logic

Freshly pinned content can take a few seconds to propagate across IPFS gateways.
The script handles this with two layers:

1. **2-second propagation wait** before the first fetch attempt
2. **4-gateway fallback** tried in priority order:

   | Priority | Gateway |
   |----------|---------|
   | 1st | Your private Pinata dedicated gateway (`PINATA_GATEWAY_URL`) |
   | 2nd | Public Pinata gateway (`gateway.pinata.cloud`) |
   | 3rd | Protocol Labs gateway (`ipfs.io`) |
   | 4th | Cloudflare IPFS gateway (`cloudflare-ipfs.com`) |

3. **5 retries per gateway** with 2-second intervals

If all gateways fail, the script prints a warning but does **not** fail the
blockchain portion — the CID is still safely stored on-chain.

---

## How the Hash Is Stored On-Chain

`CredentialManager.sol` stores:

```solidity
credentialHash = keccak256(abi.encodePacked(credentialCid))
```

Off-chain equivalent (ethers.js):

```typescript
const credentialHash = ethers.keccak256(ethers.toUtf8Bytes(cid));
```

To verify a downloaded document:

```typescript
// 1. Hash the CID string — must match credential.credentialHash
const cidHash = ethers.keccak256(ethers.toUtf8Bytes(cid));

// 2. Hash the raw downloaded text — proves content is unchanged
const contentHash = ethers.keccak256(ethers.toUtf8Bytes(rawDownloadedText));
```

---

## Frontend Integration (React / ethers.js)

The frontend Pinata helper is at `frontend/src/utils/pinata.js`.

```javascript
import { uploadFileToIPFS, uploadJSONToIPFS } from '../utils/pinata';

// Upload a credential JSON
const result = await uploadJSONToIPFS(vcObject, { name: 'credential.json' });

if (result.success) {
  // Pass the raw CID string to the contract
  const tx = await credentialManager.issueCredential(
    subjectAddress,
    schemaHash,
    result.cid,   // CredentialManager hashes this internally
    expiresAt
  );
  await tx.wait();
}
```

Frontend env vars (Vite — must be prefixed with `VITE_`):

```env
VITE_PINATA_JWT=
VITE_PINATA_GATEWAY_URL=
```

---

## Verified Sepolia Test Run

| Field | Value |
|-------|-------|
| CID | `QmbqxE3ULrVM2Yz5G7m7otPVo1PZnGVLPqoHtSx884vWfn` |
| Credential ID | `0x5ddabf3c...ccd3087` |
| Tx Hash | `0x2bed9e2b...c1729` |
| Block | `11332099` |
| Gas Used | `165,298` |
| Network | Ethereum Sepolia (chainId 11155111) |
