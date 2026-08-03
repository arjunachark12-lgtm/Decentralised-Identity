# System Architecture

## System Overview
The Decentralized Identity System leverages a modular architecture split into on-chain registries, off-chain IPFS storage, and Zero-Knowledge (Groth16) cryptographic validation.

```mermaid
graph TD
    subgraph Users
        Holder[Credential Holder]
        EC[Election Commission]
    end

    subgraph Blockchain Contracts
        IR[IdentityRegistry]
        DID[DIDRegistry]
        CM[CredentialManager]
        SR[SchemaRegistry]
        TIR[TrustedIssuerRegistry]
        CV[CredentialVerifier]
        V[Verifier.sol - Groth16]
    end
    
    subgraph Off-Chain
        IPFS[(IPFS)]
        ZK[Circom Circuit]
    end

    Holder -->|Registers| IR
    Holder -->|Creates| DID
    EC -->|Issues| CM
    EC -->|Uploads JSON| IPFS
    Holder -->|Generates Proof| ZK
    Holder -->|Submits Proof| CV
    CV -->|Validates Hash| CM
    CV -->|Validates Trust| TIR
    CV -->|Verifies ZKP| V
```

## ZKP Flow Diagram
```mermaid
sequenceDiagram
    participant Holder
    participant ZK Circuit
    participant CredentialVerifier
    participant TrustedIssuerRegistry
    participant Verifier.sol

    Holder->>ZK Circuit: Provide Private Secrets (Signature, Keys, etc.)
    ZK Circuit-->>Holder: Generates proof.json
    Holder->>CredentialVerifier: verifyCredential(credId, proof)
    CredentialVerifier->>TrustedIssuerRegistry: getIssuerKeyHash(issuer)
    TrustedIssuerRegistry-->>CredentialVerifier: returns issuerKeyHash
    CredentialVerifier->>CredentialVerifier: Assert proof[4] == issuerKeyHash
    CredentialVerifier->>Verifier.sol: verifyProof(...)
    Verifier.sol-->>CredentialVerifier: TRUE
    CredentialVerifier-->>Holder: Event ProofVerified
```
