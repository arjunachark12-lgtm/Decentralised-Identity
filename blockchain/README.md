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

### CredentialManager.sol
- Credential issuance
- Credential revocation
- Credential verification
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
├── scripts/
├── test/
├── docs/
│
├── hardhat.config.ts
├── package.json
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
```

> Never commit your `.env` file or private keys.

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
- 🔄 Pinata/IPFS Integration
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
