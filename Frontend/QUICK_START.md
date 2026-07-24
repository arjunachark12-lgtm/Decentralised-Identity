# Quick Start Guide - DID Frontend

## 🚀 30 Second Setup

### 1. Install Dependencies (first time only)
```bash
cd Frontend
npm install
```

### 2. Start Development Server
```bash
npm run dev
```

Open http://localhost:5173 in your browser

## 🔧 Configuration

No setup needed! The frontend is pre-configured to run with:
- ✅ Mock IPFS (instant document generation, no uploads)
- ✅ Hardhat localhost blockchain
- ✅ Pre-configured contract addresses
- ✅ All features enabled

## 📋 Common Tasks

### Connect Your Wallet
1. Install MetaMask browser extension
2. Switch to "Localhost 8545" network
3. Click "Connect MetaMask" on any page
4. Approve connection request

### Register a New Identity
1. Click "Register" in navigation
2. Fill in your details:
   - Full Name
   - Date of Birth
   - Email
   - Phone
3. Click "Generate & Upload Identity Doc to IPFS"
4. Click "Register Identity"
5. Confirm transaction in MetaMask

### Create Your DID
1. Go to Dashboard
2. Wait for "Identity Status" to show "Active"
3. Click "Generate DID Document"
4. Click "Create on-chain DID"
5. Confirm transaction

### Upload Documents
1. Go to "Credential Management"
2. Click "Upload Credential"
3. Select a file
4. Enter document type (e.g., "Driving License")
5. File is automatically uploaded to IPFS

### Issue Credentials (Issuer Role)
1. Go to "Issuer Dashboard"
2. Enter recipient's DID or address
3. Select credential type
4. Enter credential data:
   ```
   degree=B.Sc,university=ABC University
   ```
   OR
   ```json
   {"degree": "B.Sc", "university": "ABC University"}
   ```
5. Click "Generate & Upload to IPFS"
6. Click "Issue Credential"

### Verify Credentials (Verifier Role)
1. Go to "Verifier Dashboard"
2. Enter credential ID (bytes32 hash)
3. Click "Verify Credential"
4. View verification results

## 🎯 Test Scenarios

### Scenario 1: Complete Flow (5 min)
1. ✅ Connect wallet
2. ✅ Register identity
3. ✅ Create DID
4. ✅ Upload document
5. ✅ View in dashboard

### Scenario 2: Credential Issuance (3 min)
1. ✅ Switch to "Issuer" role (login with issuer credentials)
2. ✅ Issue credential to your own DID
3. ✅ Switch to "Verifier" role
4. ✅ Verify the credential

### Scenario 3: Multi-user Demo (10 min)
1. ✅ Create User 1: Register identity
2. ✅ Create User 2: Register identity
3. ✅ As Issuer: Issue credential to User 2
4. ✅ As User 2: See credential in dashboard
5. ✅ As Verifier: Verify User 2's credential

## 📱 Features by Page

### Login Page
- Email login
- Role selection (User, Issuer, Verifier, Admin)
- Password validation
- Link to registration

### Register Page
- Personal information form
- Automatic identity document generation
- IPFS upload with confirmation
- On-chain identity registration
- MetaMask connection required

### Dashboard (User)
- View wallet address
- Check identity status
- See DID information
- Create on-chain DID
- Manage uploaded credentials
- View credential table

### Credential Management
- View all credentials
- Upload new documents to IPFS
- See IPFS CIDs
- Download/view documents
- Delete credentials

### Issuer Dashboard
- Issue new credentials
- Set expiration dates
- Custom credential data
- Automatic IPFS upload
- View issued credentials history

### Verifier Dashboard
- Search and verify credentials
- View detailed verification results
- Check credential validity
- View issuer and holder information

### Admin Dashboard
- System statistics
- User management
- Issuer management
- Verifier management
- Credential audit log
- Recently revoked credentials

## 🔍 Viewing IPFS Data

When you upload documents in mock mode:
1. You'll see a fake CID (starts with "Qm")
2. Click "View" in credentials table to see the document
3. In production, documents are stored on real IPFS

Example mock CID:
```
QmAB12CD34EF56GH78IJ90KL
```

## ⚙️ Customization

### Use Real Pinata (Production)
1. Get JWT from https://pinata.cloud
2. Edit `.env.local`:
   ```env
   VITE_USE_MOCK_IPFS=false
   VITE_PINATA_JWT=your_jwt_here
   ```
3. Restart dev server
4. Documents now upload to real IPFS

### Change Network
Edit `.env.local`:
```env
VITE_CHAIN_ID=0xaa36a7  # Sepolia testnet
```

### Update Contract Addresses
Edit `.env.local` if you deploy to different addresses:
```env
VITE_IDENTITY_REGISTRY_ADDRESS=0x...
VITE_DID_REGISTRY_ADDRESS=0x...
VITE_CREDENTIAL_MANAGER_ADDRESS=0x...
```

## 🐛 Troubleshooting

### "MetaMask is not installed"
→ Install MetaMask browser extension

### "Connected network does not match"
→ Switch MetaMask to "Localhost 8545"

### "Cannot read property 'request' of undefined"
→ MetaMask not connected, click "Connect MetaMask" button

### "Failed to upload credential"
→ In mock mode, uploads are instant. In real mode, check Pinata JWT

### "Transaction failed"
→ Ensure wallet has test ETH, check gas settings

### "Invalid CID"
→ Copy full CID from the alert message, paste in form

## 📊 Testing with Different Roles

Use these demo accounts:
```
User: user@example.com / password123
Issuer: issuer@example.com / password123
Verifier: verifier@example.com / password123
Admin: admin@example.com / password123
```

## 💡 Tips & Tricks

- **Save CIDs:** Copy important CIDs for manual submission
- **Bulk Upload:** Use the upload button multiple times
- **Quick Test:** Use mock IPFS mode for fast testing
- **Export Data:** Use browser DevTools to check localStorage
- **Reset:** Clear browser storage to reset local data

## 📚 More Help

- Full setup guide: `README_SETUP.md`
- Enhancement details: `ENHANCEMENT_SUMMARY.md`
- Blockchain contracts: See `../blockchain/` folder
- Smart contract docs: Check contract ABIs in `src/utils/contracts.js`

## 🎉 You're Ready!

Start the dev server and explore the DID system:
```bash
npm run dev
```

Visit http://localhost:5173 and enjoy! 🚀
