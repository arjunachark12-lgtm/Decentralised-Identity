# UI Flow

1. **Landing Page (`/`)**: Connect Wallet and overview of ZK capabilities.
2. **Dashboard (`/dashboard`)**: Unified view of Identity status, Credential counts, and Proofs.
3. **Identity Management (`/identity`)**: Register your address into the `IdentityRegistry`.
4. **Credentials (`/credentials`)**: View IPFS-backed credentials issued to your DID.
5. **ZK Proofs (`/proofs`)**: Generate Groth16 proofs locally in the browser using SnarkJS. Requires the ZK Artifacts (`voter_id.wasm`).
6. **On-Chain Verification (`/verify`)**: Submit the `proof.json` and `public.json` to the `CredentialVerifier` smart contract.
