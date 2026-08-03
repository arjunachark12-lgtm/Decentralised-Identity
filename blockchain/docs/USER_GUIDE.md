# User Guide

## Core Workflows

The repository provides automated scripts for every step of the lifecycle.

### 1. Issuing a Credential
To issue a new VoterID credential to a holder:
```bash
npx hardhat run scripts/issue-voter-id.ts
```
*Creates a DID, registers the Identity, mocks the IPFS upload, and issues the credential via `CredentialManager`.*

### 2. Generating a ZK Proof
To generate a valid witness and Groth16 proof:
```bash
npx ts-node scripts/generate-input.ts
node voter_id_js/generate_witness.js voter_id_js/voter_id.wasm input.json witness.wtns
npx hardhat run scripts/generate-proof.ts
```
*Produces `proof.json` and `public.json`.*

### 3. On-chain Verification
To submit the generated proof to the blockchain:
```bash
npx hardhat run scripts/verify-proof.ts
```
*Validates the proof against the `CredentialVerifier` contract.*

### 4. Running the Master Demo
To execute the entire E2E pipeline autonomously:
```bash
npx hardhat run scripts/run-demo.ts
```
