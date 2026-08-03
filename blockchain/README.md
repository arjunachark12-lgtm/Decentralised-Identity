# Decentralized Identity System

A blockchain-based Decentralized Identity (DID) platform built on **Ethereum**, **Solidity**, and **Hardhat**. The system enables decentralized identity registration, DID management, and verifiable credential issuance while providing a modular architecture for future Zero-Knowledge Proof (ZKP) integration.

---

## ✨ Features

- Decentralized Identity Registration
- Ethereum DID Management
- Verifiable Credential Issuance
- Role-Based Access Control (RBAC)
- Hardhat Ignition Deployment
- Ethereum Sepolia Testnet Support
- IPFS-ready Architecture
- Future Circom + Groth16 Integration

---

## 🏗 Architecture

The blockchain layer consists of three primary smart contracts:

### IdentityRegistry.sol
- Identity registration
- Identity lifecycle management
- RBAC implementation
- Identity status management

### DIDRegistry.sol
- DID creation
- DID document management
- Controller management
- DID resolution

### 3. CredentialManager.sol
- Credential issuance
- Credential revocation
- Credential verification

### 4. Validation Layer (V1.1)
The ZK gateway, completely decoupled into three responsibilities:
- **`SchemaRegistry`**: A central directory for document schemas (e.g. `VoterIDCard`, `Passport`).
- **`TrustedIssuerRegistry`**: Maps specific issuers (e.g. Election Commission) to the schemas they can issue.
- **`CredentialVerifier`**: The gatekeeper. It takes a Groth16 `Proof` struct, binds it to the on-chain credential via `proof.publicSignals[0] == credentialHash`, checks all registries, and safely wraps the future `snarkjs` verifier.
- Credential metadata management

---

## 📁 Project Structure

```text
blockchain/
│
├── contracts/
│   ├── IdentityRegistry.sol
│   ├── DIDRegistry.sol
│   ├── CredentialManager.sol
│   └── interfaces/
│
├── ignition/
│   └── modules/
│
├── config/
│   └── deployedAddresses.ts   ← Sepolia contract addresses
│
├── scripts/
│   ├── ipfs-helper.ts         ← Pinata upload helper
│   ├── test-ipfs-flow.ts      ← end-to-end IPFS + blockchain test
│   ├── check-roles.ts         ← pre-flight role/identity check
│   └── grant-issuer-role.ts   ← one-shot ISSUER_ROLE grant
│
├── test/
├── hardhat.config.ts
├── .env.example
└── README.md
```

---

## 🚀 Quick Start

Install dependencies

```bash
npm install
```

Compile contracts

```bash
npx hardhat compile
```

Deploy to Sepolia

```bash
npx hardhat ignition deploy ignition/modules/IdentitySystem.ts --network sepolia
```

Run tests

```bash
npx hardhat test
```

---

## 🔐 Environment Variables

Create a `.env` file from the template.

```bash
cp .env.example .env
```

Required variables

```text
PRIVATE_KEY=
ALCHEMY_API_URL=
ETHERSCAN_API_KEY=

# Pinata / IPFS (required for IPFS scripts)
PINATA_JWT=
PINATA_GATEWAY_URL=
USE_PINATA=
```

> Never commit your `.env` file or private keys.

---

## 🗂 IPFS Integration Test

The system uses [Pinata](https://pinata.cloud) to pin credential documents to IPFS.
Only the keccak256 hash of the CID is stored on-chain — the document stays off-chain.

**Pre-conditions**

```bash
# 1. Check that your wallet has identity, DID, and ISSUER_ROLE
npx hardhat run scripts/check-roles.ts --network sepolia

# 2. If ISSUER_ROLE is missing, grant it (wallet must hold DEFAULT_ADMIN_ROLE)
npx hardhat run scripts/grant-issuer-role.ts --network sepolia
```

**Run the end-to-end test**

```bash
npx hardhat run scripts/test-ipfs-flow.ts --network sepolia
```

The script uploads a sample `UniversityDegree` credential JSON to Pinata,
calls `CredentialManager.issueCredential()` on Sepolia with the returned CID,
then downloads the document and verifies both hashes (CID hash and content hash)
against the on-chain record. Uses a 4-gateway retry fallback if propagation is slow.

See [`IPFS_INTEGRATION.md`](../IPFS_INTEGRATION.md) for full details.

---

## 📖 Documentation

- Deployment Guide → `DEPLOYMENT.md`
- Architecture Documentation → `docs/`
- Smart Contract Documentation → `contracts/`

---

## 🛣 Roadmap

- ✅ Identity Registry
- ✅ DID Registry
- ✅ Credential Manager
- ✅ Sepolia Deployment
- ✅ Pinata/IPFS Integration
- 🔄 ZKP Verifier Contract
- 🔄 Circom + Groth16 Integration
- 🔄 Frontend Integration
- 🔄 Production Deployment

---

## 👥 Contributors

- **Satyam Krishna** — Smart Contracts, Blockchain Architecture, Deployment
- **Rohan** — Smart Contract Refinement, IPFS Integration
- **Jitaditya** — IPFS Integration, Frontend Support

---

## License

This project is developed for academic research and educational purposes.
