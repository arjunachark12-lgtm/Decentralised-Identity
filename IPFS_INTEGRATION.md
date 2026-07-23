# IPFS / Pinata Integration

This document outlines the IPFS and Pinata integration layer for the Decentralized Identity System. We use IPFS to store verifiable credential documents and schemas off-chain, ensuring the blockchain only stores reference hashes (CIDs).

## 1. The Upload Flow

1. **User Uploads Document**: A user provides a file (e.g., PDF, image) or a JSON payload containing their Verifiable Credential via the frontend.
2. **Pinata/IPFS Upload**: The helper (`frontend/src/utils/pinata.js`) constructs a `FormData` request and sends it to the Pinata API using your configured JWT.
3. **CID Returned**: Pinata pins the file to IPFS and returns the `IpfsHash` (CID).
4. **On-Chain Transaction**: The frontend passes this `CID` to the `issueCredential` function in `CredentialManager.sol`.
5. **Smart Contract Storage**: The `CredentialManager` hashes the `credentialCid` string (using `keccak256`) and stores only the resulting hash on-chain, saving gas and ensuring the actual document remains off-chain.

## 2. Environment Variables

To make this work, you must add the following to your local `.env` files. **Never commit your `.env` files with real secrets.**

### Frontend (`frontend/.env`)
For Vite (React), variables must be prefixed with `VITE_`:
```env
VITE_PINATA_JWT=eyJhbGciOiJIUzI1NiIsInR5...
VITE_PINATA_GATEWAY_URL=turquoise-fashionable-muskox-524.mypinata.cloud
```

### Backend (`blockchain/.env`)
For Hardhat scripts (if you run Node.js upload scripts):
```env
PINATA_JWT=eyJhbGciOiJIUzI1NiIsInR5...
PINATA_GATEWAY_URL=turquoise-fashionable-muskox-524.mypinata.cloud
```

*Note: The `pinata.js` helper is designed to work in both environments and will automatically check `import.meta.env` first, followed by `process.env`.*

## 3. How to Use the Helper

The reusable IPFS helper is located at `frontend/src/utils/pinata.js`.

### Frontend Example (React / Vite)
```javascript
import { uploadFileToIPFS, uploadJSONToIPFS } from '../utils/pinata';

// 1. Uploading a File (e.g. from an <input type="file" />)
async function handleFileUpload(file) {
  const result = await uploadFileToIPFS(file, { name: 'MyPassport.pdf' });
  if (result.success) {
    console.log("Uploaded! CID:", result.cid);
    console.log("Gateway URL:", result.url);
    return result.cid;
  }
}

// 2. Uploading a JSON Document (Verifiable Credential)
async function handleJSONUpload(vcObject) {
  const result = await uploadJSONToIPFS(vcObject, { name: 'credential.json' });
  if (result.success) {
    console.log("JSON Uploaded! CID:", result.cid);
    return result.cid;
  }
}
```

## 4. Integration with `CredentialManager`

Once you have the `CID` from the upload helper, you can pass it directly to the blockchain via `ethers.js`.

```javascript
import { ethers } from 'ethers';
// Assuming `contract` is your connected CredentialManager instance
// and `cid` is the result from uploadFileToIPFS()

async function issue(subjectAddress, schemaHash, cid, expiresAt) {
  // The contract expects `credentialCid` as a string.
  // It will internally hash it and store it to save space!
  const tx = await contract.issueCredential(
    subjectAddress, 
    schemaHash, 
    cid,        // Pass the CID string here
    expiresAt
  );
  
  await tx.wait();
  console.log("Credential issued successfully!");
}
```

## 5. Warnings and Follow-up Tasks

* **Gateway Privacy:** The Pinata Gateway URL is public by default unless you configure gateway access controls on Pinata. Since identity documents are sensitive, ensure credentials are encrypted *before* uploading them to IPFS, or restrict the Pinata gateway.
* **CORS Configuration:** If uploading directly from the frontend React app, ensure your Pinata API keys allow requests from your local dev server (`localhost:5173`) and production domain.
* **Large Files:** The `FormData` implementation supports large files, but for extremely large files, consider showing an upload progress bar in the UI in the future (this requires moving from `fetch` to `XMLHttpRequest` or `axios`).
