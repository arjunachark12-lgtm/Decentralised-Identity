# Blockchain Network Design Document

**Project**: AI-Enabled Blockchain-Based Unified Digital Identity Management System  
**Module**: Student 1 — Blockchain Network & Smart Contracts  
**Week**: 2 — Independent Design  
**Author**: Satyam Krishna  
**Date**: 2026-06-22

---

## 1. Executive Summary

This document details the blockchain network architecture for the Unified Digital Identity Management System. The system uses Ethereum-compatible blockchain infrastructure to store tamper-proof identity records, resolve Decentralized Identifiers (DIDs), and manage verifiable credentials. Off-chain document storage is handled via IPFS (Pinata), with only content hashes stored on-chain to minimize gas costs.

---

## 2. Network Architecture Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                        NETWORK TOPOLOGY                          │
│                                                                  │
│  ┌─────────────┐    ┌──────────────┐    ┌────────────────────┐  │
│  │  Development │    │   Testing     │    │   Production       │  │
│  │  (Hardhat)   │    │  (Sepolia)    │    │  (Sepolia Testnet) │  │
│  │              │    │              │    │                    │  │
│  │  Local Node  │───▶│  Public      │───▶│  Final Deployed    │  │
│  │  Port: 8545  │    │  Testnet     │    │  Contracts         │  │
│  │  Chain: 31337│    │  Chain: 11155│    │  Verified on       │  │
│  │              │    │  111         │    │  Etherscan          │  │
│  └──────┬───────┘    └──────┬───────┘    └─────────┬──────────┘  │
│         │                   │                      │             │
│         └───────────┬───────┘──────────────────────┘             │
│                     │                                            │
│              ┌──────▼───────┐                                    │
│              │  Pinata IPFS │                                    │
│              │  (Off-chain) │                                    │
│              │  Documents   │                                    │
│              └──────────────┘                                    │
└──────────────────────────────────────────────────────────────────┘
```

---

## 3. Network Environments

### 3.1 Development — Hardhat Local Network

| Parameter          | Value                            |
|--------------------|----------------------------------|
| **Network Type**   | Hardhat EDR Simulated (In-memory)|
| **Chain ID**       | 31337                            |
| **Consensus**      | Instant mining (auto-mine)       |
| **Block Gas Limit**| 30,000,000                       |
| **Accounts**       | 20 pre-funded accounts (10,000 ETH each) |
| **Solidity Version**| 0.8.28                          |
| **EVM Version**    | Default (Shanghai)               |

**Purpose**: Rapid development, unit testing, integration testing. All contract interactions are instant with no gas cost.

**Configuration** (`hardhat.config.ts`):
```typescript
hardhatMainnet: {
  type: "edr-simulated",
  chainType: "l1",
}
```

### 3.2 Testing — Sepolia Testnet

| Parameter          | Value                            |
|--------------------|----------------------------------|
| **Network Type**   | HTTP (JSON-RPC)                  |
| **Chain ID**       | 11155111                         |
| **Consensus**      | Proof of Stake                   |
| **Block Time**     | ~12 seconds                      |
| **RPC Provider**   | Alchemy / Infura (configurable)  |
| **Faucet**         | sepoliafaucet.com / Alchemy faucet |

**Purpose**: Pre-deployment validation on a public testnet. Tests real-world conditions (gas estimation, block confirmation, network latency).

**Configuration** (`hardhat.config.ts`):
```typescript
sepolia: {
  type: "http",
  chainType: "l1",
  url: configVariable("SEPOLIA_RPC_URL"),
  accounts: [configVariable("SEPOLIA_PRIVATE_KEY")],
}
```

### 3.3 Layer 2 Support — Optimism (Optional)

| Parameter          | Value                            |
|--------------------|----------------------------------|
| **Network Type**   | EDR Simulated (OP chain type)    |
| **Chain Type**     | op (Optimism)                    |
| **Purpose**        | Future L2 deployment for lower gas costs |

Already configured in the Hardhat setup for future scalability.

---

## 4. Chain Selection Rationale

| Criteria                  | Ethereum Sepolia (Selected) | Polygon Mumbai | BSC Testnet |
|---------------------------|:---------------------------:|:--------------:|:-----------:|
| EVM Compatibility         | ✅ Native                   | ✅ Yes         | ✅ Yes      |
| Hardhat 3 Support         | ✅ First-class              | ⚠️ Plugin      | ⚠️ Plugin   |
| OpenZeppelin Compatibility| ✅ Full                     | ✅ Full        | ✅ Full     |
| Etherscan Verification    | ✅ Native                   | ✅ Polygonscan | ✅ BSCscan  |
| Faucet Availability       | ✅ Multiple free faucets    | ⚠️ Limited     | ✅ Available|
| Academic/Project Use      | ✅ Industry standard        | ✅ Good        | ⚠️ Less common |
| MetaMask Integration      | ✅ Built-in                 | ✅ Easy add    | ✅ Easy add |

**Decision**: Ethereum Sepolia is chosen as the primary testnet because it is the canonical Ethereum test network with best-in-class tooling support, aligns with Hardhat 3's native configuration, and is the industry standard for academic blockchain projects.

---

## 5. Gas Optimization Strategy

### 5.1 Storage Patterns

| Strategy | Description | Estimated Gas Savings |
|----------|-------------|----------------------|
| **Hash-only on-chain** | Store `keccak256(data)` on-chain, full data on IPFS | ~80% vs full on-chain storage |
| **Packed structs** | Use `uint48` for timestamps, `uint8` for enums | ~30% per struct write |
| **Events for indexing** | Emit events instead of storing queryable data | ~90% vs storage-based indexing |
| **Bytes32 for strings** | Use `bytes32` for short fixed-length strings | ~50% vs dynamic string storage |
| **Mapping over arrays** | Use mappings for lookups, avoid on-chain iteration | Prevents O(n) gas growth |

### 5.2 Estimated Gas Costs (Hardhat Local Benchmarks)

| Operation                 | Estimated Gas | Cost at 20 gwei (Sepolia) |
|--------------------------|---------------|---------------------------|
| Register Identity        | ~150,000      | ~0.003 ETH                |
| Update Profile           | ~60,000       | ~0.0012 ETH               |
| Create DID               | ~120,000      | ~0.0024 ETH               |
| Update DID Document      | ~45,000       | ~0.0009 ETH               |
| Issue Credential         | ~130,000      | ~0.0026 ETH               |
| Verify Credential (view) | ~0 (free)     | Free (view function)      |
| Revoke Credential        | ~35,000       | ~0.0007 ETH               |

*(Estimates will be validated during Week 3 Core Build)*

---

## 6. IPFS Integration Architecture (Pinata)

```
┌──────────────┐         ┌──────────────┐         ┌──────────────┐
│   User /     │  1. Upload│   Pinata     │  3. CID  │  Smart       │
│   Frontend   │─────────▶│   IPFS API   │─────────▶│  Contract    │
│   (Student 2)│  Document │              │  stored  │  (on-chain)  │
│              │          │  Returns CID │  on-chain │              │
└──────────────┘          └──────┬───────┘          └──────────────┘
                                 │
                          2. File pinned
                          on IPFS network
                                 │
                          ┌──────▼───────┐
                          │  IPFS Network│
                          │  (Distributed│
                          │   Storage)   │
                          └──────────────┘
```

### 6.1 Data Flow

1. **Upload**: User submits identity document → Frontend/Backend uploads to Pinata → Receives IPFS CID (Content Identifier)
2. **Store**: CID is passed to smart contract → Stored alongside identity/credential hash on-chain
3. **Retrieve**: Anyone with the CID can fetch the document from IPFS → Verify by comparing on-chain hash with `keccak256(fetched_data)`

### 6.2 What Goes Where

| Data | Storage | Rationale |
|------|---------|-----------|
| Identity metadata (name, email hash, status) | **On-chain** | Tamper-proof, queryable by contracts |
| Identity documents (ID scans, certificates) | **IPFS (Pinata)** | Too large for on-chain, content-addressed |
| IPFS CID reference | **On-chain** | Links on-chain record to off-chain document |
| DID Documents (JSON-LD) | **IPFS (Pinata)** | Standard W3C format, referenced by CID |
| Credential data (raw) | **IPFS (Pinata)** | Privacy — only hash stored on-chain |
| Credential hash | **On-chain** | Verification anchor |

### 6.3 Pinata Configuration

| Parameter | Value |
|-----------|-------|
| **API Endpoint** | `https://api.pinata.cloud` |
| **Pin JSON** | `POST /pinning/pinJSONToIPFS` |
| **Pin File** | `POST /pinning/pinFileToIPFS` |
| **Gateway** | `https://gateway.pinata.cloud/ipfs/<CID>` |
| **Auth** | Bearer token (JWT) or API Key + Secret |

---

## 7. Security Architecture

### 7.1 On-Chain Security

| Measure | Implementation |
|---------|----------------|
| **Access Control** | OpenZeppelin `AccessControl` with `ADMIN_ROLE`, `VERIFIER_ROLE`, `ISSUER_ROLE` |
| **Reentrancy Protection** | OpenZeppelin `ReentrancyGuard` on state-changing functions |
| **Input Validation** | Require checks for zero address, empty data, valid state transitions |
| **Pausability** | OpenZeppelin `Pausable` — admin can pause contracts in emergencies |
| **Event Logging** | All state changes emit events for off-chain audit trail |

### 7.2 Off-Chain Security

| Measure | Implementation |
|---------|----------------|
| **Private Keys** | Never committed to Git — stored in `.env` (gitignored) or Hardhat keystore |
| **Pinata API Keys** | Environment variables only |
| **Document Privacy** | Documents encrypted before IPFS upload (handled by Student 2/4) |

---

## 8. Inter-Module API Contracts

This section defines how other students' modules interact with the blockchain layer.

### 8.1 Student 2 (Frontend Portal) Integration Points

| Action | Contract | Function | Web3 Call Type |
|--------|----------|----------|----------------|
| Register user | IdentityRegistry | `registerIdentity()` | Transaction (write) |
| View profile | IdentityRegistry | `getIdentity()` | Call (read, free) |
| Upload document | IPFS Helper | Pinata API | HTTP (off-chain) |
| Connect wallet | — | MetaMask `eth_requestAccounts` | Wallet RPC |

### 8.2 Student 3 (AI Fraud Detection) Integration Points

| Action | Contract | Function | Web3 Call Type |
|--------|----------|----------|----------------|
| Flag suspicious identity | IdentityRegistry | `flagIdentity()` | Transaction (write) |
| Get identity for analysis | IdentityRegistry | `getIdentity()` | Call (read, free) |
| Log fraud score | CredentialManager | Event listening | WebSocket/polling |

### 8.3 Student 4 (Auth & Access Control) Integration Points

| Action | Contract | Function | Web3 Call Type |
|--------|----------|----------|----------------|
| Verify identity exists | IdentityRegistry | `isRegistered()` | Call (read, free) |
| Check roles | IdentityRegistry | `hasRole()` | Call (read, free) |
| Verify credential | CredentialManager | `verifyCredential()` | Call (read, free) |

---

## 9. Development & Deployment Pipeline

```
┌─────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│  Write   │───▶│ Compile  │───▶│  Test    │───▶│ Deploy   │───▶│  Verify  │
│ Solidity │    │ Hardhat  │    │ Mocha +  │    │ Ignition │    │ Etherscan│
│          │    │          │    │ Chai     │    │ Module   │    │          │
└──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────────┘

Commands:
1. npx hardhat compile           # Compile contracts
2. npx hardhat test              # Run full test suite
3. npx hardhat ignition deploy   # Deploy to local
   ignition/modules/IdentitySystem.ts
4. npx hardhat ignition deploy   # Deploy to Sepolia
   --network sepolia
   ignition/modules/IdentitySystem.ts
```

---

## 10. Technology Stack Summary

| Layer | Technology | Version |
|-------|-----------|---------|
| **Blockchain Framework** | Hardhat | 3.9.0 |
| **Smart Contract Language** | Solidity | 0.8.28 |
| **Contract Library** | OpenZeppelin Contracts | 5.6.1 |
| **Ethereum Library** | ethers.js | 6.16.0 |
| **Testing** | Mocha + Chai | Latest |
| **Type Safety** | TypeScript | 6.0.3 |
| **Deployment** | Hardhat Ignition | 3.1.7 |
| **Off-chain Storage** | Pinata (IPFS) | REST API v2 |
| **Wallet** | MetaMask | Browser Extension |
| **Testnet** | Ethereum Sepolia | Chain ID: 11155111 |

---

## 11. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Sepolia faucet rate limits | Medium | Low | Obtain testnet ETH early; use local network for most testing |
| Gas costs exceed estimates | Low | Medium | Implement gas optimization patterns; benchmark during Week 3 |
| Pinata API downtime | Low | Low | Graceful fallback; contracts work without IPFS (CID field optional) |
| Contract upgrade needed | Medium | High | Design with proxy pattern awareness; document upgrade path |
| Cross-module API mismatch | Medium | High | Freeze API contract in Week 2; share this document with all students |

---

*End of Blockchain Network Design Document*
