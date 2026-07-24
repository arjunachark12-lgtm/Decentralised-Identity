# DID Frontend - Setup and Usage Guide

This is a React-based frontend for the Decentralized Identity (DID) blockchain system with full IPFS integration.

## Features

✅ **Blockchain Integration**
- MetaMask wallet connection
- Identity registration on-chain
- DID creation with IPFS documents
- Credential issuance and verification

✅ **IPFS Integration**
- Document uploads to IPFS (via Pinata or mock mode)
- Identity documents
- DID documents
- Verifiable credentials

✅ **User Roles**
- User: Manage credentials and identity
- Issuer: Issue credentials to users
- Verifier: Verify credentials
- Admin: System management

## Prerequisites

- Node.js 16+ installed
- npm or yarn package manager
- MetaMask browser extension
- (Optional) Pinata account for real IPFS uploads

## Installation

### 1. Install Dependencies

```bash
cd Frontend
npm install
```

### 2. Configure Environment Variables

Copy the example file:

```bash
cp .env.example .env.local
```

Edit `.env.local` and update the following:

```env
# Smart Contract Addresses (update if deployed to different network)
VITE_IDENTITY_REGISTRY_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
VITE_DID_REGISTRY_ADDRESS=0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
VITE_CREDENTIAL_MANAGER_ADDRESS=0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0

# Network Configuration
VITE_CHAIN_ID=0x7a69  # Hardhat localhost

# IPFS Configuration (choose one)

# Option A: Use Mock IPFS (Development - No uploads, instant CIDs)
VITE_USE_MOCK_IPFS=true

# Option B: Use Real Pinata IPFS (Production)
VITE_USE_MOCK_IPFS=false
VITE_PINATA_JWT=your_pinata_jwt_here
```

### 3. Get Pinata JWT (Optional, for real IPFS)

1. Visit https://pinata.cloud and sign up (free tier: 1GB/month)
2. Go to API Keys → API Keys
3. Create a new API Key or JWT token
4. Copy the JWT token to `VITE_PINATA_JWT` in `.env.local`

## Running the Application

### Development Server

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### Build for Production

```bash
npm run build
```

## Usage Guide

### 1. Connect Wallet

- Click "Connect MetaMask" on any page
- Approve the connection in MetaMask
- Make sure you're on the correct network (Hardhat localhost)

### 2. Register Identity

1. Go to **Register** page
2. Fill in your personal information
3. Click "Generate & Upload Identity Doc to IPFS"
4. Connect your wallet
5. Click "Register Identity"

### 3. Create DID

1. Go to **Dashboard**
2. Make sure your identity is "Active"
3. Click "Generate DID Document"
4. Click "Create on-chain DID"

### 4. Upload Documents

1. Go to **Credential Management**
2. Click "Upload Credential"
3. Select a file
4. Enter document type
5. File is uploaded to IPFS automatically

### 5. Issue Credentials (Issuer Role)

1. Go to **Issuer Dashboard**
2. Enter user's DID or address
3. Select credential type
4. Add credential data (JSON format or key=value pairs)
5. Click "Generate & Upload to IPFS"
6. Click "Issue Credential"

Example credential data:
```json
{"degree": "B.Sc Computer Science", "university": "IIT Delhi"}
```

Or:
```
degree=B.Sc Computer Science,university=IIT Delhi
```

### 6. Verify Credentials (Verifier Role)

1. Go to **Verifier Dashboard**
2. Enter credential ID (bytes32 hash)
3. Click "Verify Credential"
4. View verification result

## Troubleshooting

### MetaMask Connection Issues

- Make sure MetaMask is installed
- Check that you're on the correct network
- Try refreshing the page and reconnecting

### IPFS Upload Failures

- If using real Pinata, verify your JWT is valid
- Check that VITE_USE_MOCK_IPFS is set correctly
- For mock mode, uploads generate fake CIDs instantly (no real upload)

### Contract Address Errors

- Verify contract addresses in `.env.local` match your deployment
- Run the blockchain deployment scripts first
- Check network compatibility

### Transaction Failures

- Ensure wallet has enough test ETH
- Check gas settings in MetaMask
- Verify smart contract permissions for your wallet

## Environment Variables Reference

| Variable | Purpose | Example |
|----------|---------|---------|
| `VITE_IDENTITY_REGISTRY_ADDRESS` | Identity Registry contract | `0x5FbDB2...` |
| `VITE_DID_REGISTRY_ADDRESS` | DID Registry contract | `0xe7f172...` |
| `VITE_CREDENTIAL_MANAGER_ADDRESS` | Credential Manager contract | `0x9fE467...` |
| `VITE_CHAIN_ID` | Target blockchain network | `0x7a69` |
| `VITE_USE_MOCK_IPFS` | Use mock IPFS (dev) | `true` or `false` |
| `VITE_PINATA_JWT` | Pinata API JWT (optional) | `Bearer token...` |

## Project Structure

```
Frontend/
├── src/
│   ├── components/          # React components
│   │   ├── Login.jsx
│   │   ├── Register.jsx
│   │   ├── CredentialTable.jsx
│   │   └── ...
│   ├── pages/              # Page components
│   │   ├── LoginPage.jsx
│   │   ├── DashboardPage.jsx
│   │   ├── IssuerDashboard.jsx
│   │   └── ...
│   ├── utils/              # Utility functions
│   │   ├── metamask.js     # MetaMask interactions
│   │   ├── contracts.js    # Smart contract ABIs
│   │   └── ipfs.js         # IPFS upload utilities
│   └── App.jsx
├── .env.example            # Environment variables template
├── package.json
└── vite.config.js
```

## Key Technologies

- **React 19**: UI framework
- **Vite**: Build tool & dev server
- **Ethers.js**: Blockchain interactions
- **Pinata**: IPFS pinning service
- **React Router**: Page navigation
- **React Icons**: Icon library

## Smart Contract Methods

### Identity Registry
- `registerIdentity(cid)` - Register identity on-chain
- `canRegister(address)` - Check if address can register
- `isActiveIdentity(address)` - Check if identity is active

### DID Registry
- `createDID(cid)` - Create on-chain DID
- `toDIDString(address)` - Get DID string for address
- `isDIDActive(address)` - Check if DID is active

### Credential Manager
- `issueCredential(subject, schemaHash, cid, expiresAt)` - Issue credential
- `getCredential(credentialId)` - Fetch credential details
- `isCredentialValid(credentialId)` - Verify credential

## Common Tasks

### Reset Local Storage

```javascript
// In browser console
localStorage.clear();
```

### View IPFS Documents

If using real Pinata, access documents at:
```
https://gateway.pinata.cloud/ipfs/{CID}
```

### Export Blockchain Data

Check the backend scripts in `../blockchain/scripts/`

## Support & Documentation

- **Blockchain Contracts**: See `../blockchain/` directory
- **Frontend Issues**: Check browser console for errors
- **IPFS Issues**: Visit https://pinata.cloud/documentation

## License

See LICENSE file in repository root
