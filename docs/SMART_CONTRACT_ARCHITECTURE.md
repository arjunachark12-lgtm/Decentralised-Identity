# Smart Contract Architecture Document

**Project**: AI-Enabled Blockchain-Based Unified Digital Identity Management System  
**Module**: Student 1 — Blockchain Network & Smart Contracts  
**Week**: 2 — Independent Design  
**Author**: Satyam Krishna  
**Date**: 2026-06-22

---

## 1. Overview

This document specifies the complete smart contract architecture for the digital identity system. The system is composed of three interdependent Solidity contracts that together provide identity registration, DID resolution, and verifiable credential management on the Ethereum blockchain.

---

## 2. Contract Relationship Diagram

```
                    ┌──────────────────────────────────┐
                    │         Contract Owner            │
                    │  (Deployer / Admin Address)       │
                    └──────────┬───────────────────────┘
                               │ grants roles
                    ┌──────────▼───────────────────────┐
                    │       IdentityRegistry            │
                    │                                   │
                    │  Roles: DEFAULT_ADMIN,            │
                    │         REGISTRY_MANAGER          │
                    │  State: identities mapping        │
                    │                                   │
                    │  ► registerIdentity()              │
                    │  ► updateIdentity()                │
                    │  ► updateStatus()                  │
                    │  ► getIdentity()                   │
                    │  ► isRegistered()                  │
                    │  ► isActive()                      │
                    └───────┬──────────────┬────────────┘
                            │              │
              references ───┘              └─── references
                            │              │
            ┌───────────────▼──┐    ┌──────▼────────────────┐
            │   DIDRegistry     │    │  CredentialManager     │
            │                   │    │                        │
            │  Roles: DID_ADMIN │    │  Roles: ISSUER,        │
            │                   │    │         CREDENTIAL_ADMIN│
            │  ► createDID()    │    │                        │
            │  ► resolveDID()   │    │  ► issueCredential()   │
            │  ► updateDID...() │    │  ► isCredentialValid() │
            │  ► deactivateDID()│    │  ► revokeCredential()  │
            │  ► isDIDActive()  │    │  ► getCredential()     │
            └───────────────────┘    └─────────┬──────────────┘
                                               │
                                               │ references
                                               ▼
                                         DIDRegistry
```

**Key Design Decision**: `DIDRegistry` and `CredentialManager` both hold a reference to `IdentityRegistry` and require users to be registered before they can create DIDs or have credentials issued. `CredentialManager` also holds a reference to `DIDRegistry` for verifying subject DIDs. This enforces a consistent identity lifecycle.

---

## 3. Contract #1 — IdentityRegistry

### 3.1 Purpose
Central registry for user identities. Every user must register here before interacting with DIDs or credentials. All PII (name, email) lives on IPFS; only the document hash is stored on-chain.

### 3.2 Inheritance
```
IdentityRegistry
  └── AccessControl    (OpenZeppelin — role management)
```

### 3.3 Data Structures

```solidity
enum IdentityStatus {
    Active,     // 0 — default; identity is valid and usable
    Suspended,  // 1 — temporarily disabled; can be re-activated by admin
    Revoked     // 2 — permanently disabled; cannot transition to any other state
}

struct Identity {
    address        owner;      // wallet that registered; canonical identifier
    IdentityStatus status;     // current lifecycle state
    uint64         createdAt;  // block.timestamp at registration
    uint64         updatedAt;  // block.timestamp of the last CID update
    bytes32        cidHash;    // keccak256(abi.encodePacked(ipfsCid))
}
```

### 3.4 State Variables

```solidity
bytes32 public constant REGISTRY_MANAGER_ROLE = keccak256("REGISTRY_MANAGER_ROLE");
mapping(address => Identity) private _identities;
```

### 3.5 Functions

| Function | Access | Description |
|----------|--------|-------------|
| `registerIdentity(string ipfsCid)` | Public | Register a new identity. Reverts if already registered. |
| `updateIdentity(string newIpfsCid)` | Owner only | Update identity details. Only callable by identity owner. |
| `updateStatus(address wallet, IdentityStatus newStatus)` | REGISTRY_MANAGER_ROLE | Mark identity as Suspended, Revoked, or Active. |
| `getIdentity(address wallet)` | Public (view) | Returns full Identity struct. |
| `isRegistered(address wallet)` | Public (view) | Returns true if registered in any state. |
| `isActive(address wallet)` | Public (view) | Returns true if Active. |

### 3.6 Events

```solidity
event IdentityRegistered(address indexed owner, bytes32 indexed cidHash, string ipfsCid, uint256 timestamp);
event IdentityUpdated(address indexed owner, bytes32 indexed oldCidHash, bytes32 indexed newCidHash, string newIpfsCid, uint256 timestamp);
event IdentityStatusChanged(address indexed wallet, IdentityStatus oldStatus, IdentityStatus newStatus, uint256 timestamp);
```

---

## 4. Contract #2 — DIDRegistry

### 4.1 Purpose
Manages Decentralized Identifiers (DIDs) following a simplified `did:ethr` method. Each active identity can create a DID that maps to a DID Document stored on IPFS.

### 4.2 Inheritance
```
DIDRegistry
  └── AccessControl    (OpenZeppelin)
```

### 4.3 DID Format

```
did:ethr:<ethereum_address_in_lowercase>
Example: did:ethr:0x1234567890abcdef1234567890abcdef12345678
```

### 4.4 Data Structures

```solidity
struct DIDDocument {
    address controller;       // wallet managing this DID
    bool    deactivated;      // whether the DID has been permanently deactivated
    uint64  createdAt;        // timestamp of DID creation
    uint64  updatedAt;        // timestamp of last update
    bytes32 docHash;          // keccak256(abi.encodePacked(didDocCid))
}
```

### 4.5 State Variables

```solidity
bytes32 public constant DID_ADMIN_ROLE = keccak256("DID_ADMIN_ROLE");
IIdentityRegistry private immutable _identityRegistry;
mapping(address => DIDDocument) private _documents;
```

### 4.6 Functions

| Function | Access | Description |
|----------|--------|-------------|
| `createDID(string didDocCid)` | Registered Active User | Create DID for msg.sender. |
| `updateDIDDocument(address subject, string newDidDocCid)` | DID Controller | Update the IPFS CID of the DID Document. |
| `transferController(address subject, address newController)` | DID Controller | Transfer the control of DID to another address. |
| `deactivateDID(address subject)` | Controller or DID_ADMIN | Permanently deactivate the DID. |
| `resolveDID(address subject)` | Public (view) | Returns DIDDocument for an address. |
| `toDIDString(address subject)` | Public (pure) | Returns canonical did:ethr DID string. |
| `isDIDActive(address subject)` | Public (view) | Returns true if DID is active and Identity is active. |

### 4.7 Events

```solidity
event DIDCreated(address indexed subject, address indexed controller, bytes32 docHash, string didDocCid, uint256 timestamp);
event DIDDocumentUpdated(address indexed subject, bytes32 oldDocHash, bytes32 newDocHash, string newDidDocCid, uint256 timestamp);
event DIDControllerChanged(address indexed subject, address oldController, address newController, uint256 timestamp);
event DIDDeactivated(address indexed subject, address deactivatedBy, uint256 timestamp);
```

---

## 5. Contract #3 — CredentialManager

### 5.1 Purpose
Manages verifiable credentials. Authorized issuers can issue credentials to identity holders with an active DID. Credential data is stored on IPFS; only the hash and metadata are on-chain.

### 5.2 Inheritance
```
CredentialManager
  └── AccessControl    (OpenZeppelin)
```

### 5.3 Data Structures

```solidity
enum CredentialStatus {
    Active,
    Revoked
}

struct Credential {
    address          issuer;
    CredentialStatus status;
    uint64           issuedAt;
    address          subject;
    uint64           expiresAt;  // 0 = never expires
    bytes32          credentialHash;
    bytes32          schemaHash;
}
```

### 5.4 State Variables

```solidity
bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");
bytes32 public constant CREDENTIAL_ADMIN_ROLE = keccak256("CREDENTIAL_ADMIN_ROLE");

IIdentityRegistry private immutable _identityRegistry;
IDIDRegistry      private immutable _didRegistry;

uint256 private _credentialNonce;
mapping(bytes32 => Credential) private _credentials;
mapping(address => bytes32[]) private _subjectCredentials;
```

### 5.5 Functions

| Function | Access | Description |
|----------|--------|-------------|
| `issueCredential(address subject, bytes32 schemaHash, string credentialCid, uint64 expiresAt)` | ISSUER_ROLE | Issue a new credential. Subject DID must be active. |
| `revokeCredential(bytes32 credentialId)` | Issuer or CREDENTIAL_ADMIN | Revoke a credential. |
| `getCredential(bytes32 credentialId)` | Public (view) | Returns full Credential struct. |
| `isCredentialValid(bytes32 credentialId)` | Public (view) | Checks status + expiration + DID/Identity validity. |
| `getCredentialsBySubject(address subject, uint256 offset, uint256 limit)` | Public (view) | Paginated fetch of credentials by subject. |

### 5.6 Events

```solidity
event CredentialIssued(bytes32 indexed credentialId, address indexed issuer, address indexed subject, bytes32 schemaHash, string credentialCid, uint64 expiresAt, uint256 timestamp);
event CredentialRevoked(bytes32 indexed credentialId, address indexed revokedBy, uint256 timestamp);
```

---

## 6. Deployment Order

Contracts must be deployed in this specific order due to dependencies:

```
Step 1:  Deploy IdentityRegistry(deployer_as_initialAdmin)
              
Step 2:  Deploy DIDRegistry(identityRegistryAddress, deployer_as_initialAdmin)

Step 3:  Deploy CredentialManager(identityRegistryAddress, didRegistryAddress, deployer_as_initialAdmin)

Step 4:  Post-deployment configuration
              │
              ├── Grant REGISTRY_MANAGER_ROLE
              ├── Grant DID_ADMIN_ROLE
              └── Grant ISSUER_ROLE / CREDENTIAL_ADMIN_ROLE
```

---

*End of Smart Contract Architecture Document*
