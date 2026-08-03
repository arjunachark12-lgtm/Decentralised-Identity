# Zero-Knowledge Proof (ZKP) Architecture

This document defines the frozen architectural specification for the Decentralized Identity System's ZKP module (Version 1). All Circom circuit implementations, trusted setups, and smart contract verifiers must strictly adhere to this design.

## 1. High-Level Concept

The ZKP module allows a user to prove a claim about their identity or credentials (e.g., "I am over 18", or "I hold a valid B.Tech degree") **without** revealing the underlying Personally Identifiable Information (PII) to the blockchain.

The anchor for trust is the `credentialHash` stored on-chain in the `CredentialManager` contract.

## 2. Core Questions & Answers

### What exactly is proved?
The circuit proves that the user possesses a credential containing specific attributes, and crucially, that this exact credential (represented by its `credentialHash` and attributes) was cryptographically signed by the trusted Issuer. The circuit proves the data satisfies a condition (e.g., Age > 18) and that the verified signature covers the exact `credentialHash` provided as a public input.

### What is public?
1. **`credentialHash`**: The keccak256 hash of the IPFS CID, which anchors the proof to the on-chain `CredentialManager`.
2. **`issuerPublicKey`**: To verify the issuer's signature inside the circuit.
3. **`schemaHash`**: The identifier of the credential type.
4. **`condition/threshold`**: The public threshold being verified (e.g., `18`).
5. **`nullifier`**: (Optional) For preventing replay attacks or double-spending proofs.

### What is private?
1. **The raw credential attributes**: The actual PII (names, exact birthdates, grades).
2. **The holder's secret**: To derive the nullifier and prove ownership.
3. **The Issuer's Signature**: A cryptographic signature (e.g., EdDSA on BabyJubJub) over the credential attributes and the `credentialHash`.

**Crucially: The IPFS CID string is NOT processed inside the circuit, and Keccak-256 is NOT computed inside the circuit.** The binding is achieved entirely through the Issuer's signature over the `credentialHash`.

### How is the proof connected to CredentialManager?
The `CredentialManager` holds the state of truth for issued credentials. When a proof is submitted to the blockchain, the verifying contract will query `CredentialManager.getCredential(credentialId)` to fetch the authoritative `credentialHash`. The ZKP is only considered valid if its public input matches this authoritative `credentialHash`.

### What does Verifier.sol expose?
The generated Verifier contract exposes a single, stateless view function:
```solidity
function verifyProof(
    uint256[2] memory a,
    uint256[2][2] memory b,
    uint256[2] memory c,
    uint256[x] memory input // Contains the public inputs (credentialHash, etc)
) public view returns (bool);
```

### What does the frontend send?
The frontend (after running the local witness generation and proving keys) sends a transaction to a new application contract (e.g., `AgeRestrictedService.sol`). The payload contains:
1. `credentialId` (to look up the hash)
2. `a, b, c` (the Groth16 cryptographic proof)
3. Any required application-specific parameters.

### What does the blockchain verify?
The application contract (e.g., `AgeRestrictedService.sol`) orchestrates the check:
1. Calls `CredentialManager.isCredentialValid(credentialId)` to ensure it hasn't been revoked.
2. Retrieves `credentialHash` from `CredentialManager`.
3. Calls `Verifier.verifyProof(a, b, c, [credentialHash, threshold])`.
4. If it returns `true`, the on-chain logic proceeds.

---

## 3. End-to-End Data Flow

This flow explicitly keeps the ZKP module decoupled from IPFS.

```text
Credential JSON
        │
        ▼
IPFS (Pinata)
        │
        ▼
CID (String)
        │
        ▼
keccak256(CID)
        │
        ▼
CredentialManager.issueCredential()
        │
        ▼
[ ON-CHAIN STATE: credentialHash ]

... time passes ...

[ CLIENT-SIDE PROVING ]
credentialHash ──────┐
issuerPublicKey ─────┤
nullifier ───────────┤
                     ▼
              Witness Generation ◄── (Private: Credential Attributes, Holder Secret, Issuer Signature)
                     │
                     ▼
               Groth16 Proof (a, b, c)
                     │
                     ▼
[ ON-CHAIN VERIFICATION ]
Verifier.sol.verifyProof(a, b, c, [credentialHash, issuerPublicKey, nullifier])
                     │
                     ▼
                true / false
```

---

## 4. Repository Layout

The ZKP module lives in its own isolated workspace, completely separated from the core blockchain deployment modules. The blockchain only imports the final `Verifier.sol`.

```text
zk/
├── README.md
├── circuits/      # .circom source files
├── inputs/        # Example inputs for testing (.json)
├── witness/       # Generated witness files (gitignored)
├── proofs/        # Generated proofs and public signals (gitignored)
├── keys/          # Proving/verification keys (ptau, zkey) (gitignored)
├── verifier/      # Generated Verifier.sol (exported to blockchain/contracts/)
└── scripts/       # Automation for trusted setup, compilation, and generation
```

---

## 5. Contract Interfaces (Frozen)

Instead of tight coupling, the architecture uses minimal interfaces:

```solidity
interface ICredentialManager {
    function isCredentialValid(bytes32 credentialId) external view returns (bool);
    function getCredential(bytes32 credentialId) external view returns (
        address issuer,
        uint8 status,
        uint64 issuedAt,
        address subject,
        uint64 expiresAt,
        bytes32 credentialHash,
        bytes32 schemaHash
    );
}

interface IVerifier {
    function verifyProof(
        uint256[2] memory a,
        uint256[2][2] memory b,
        uint256[2] memory c,
        uint256[1] memory input // Public input: credentialHash
    ) external view returns (bool);
}
```

## 6. Implementation Prerequisites
Do **not** begin writing `.circom` circuits or running the trusted setup until this document is approved and frozen by the architecture team.
