# Security Report

## Threat Model & Mitigations

### 1. Proof Spoofing (Issuer Impersonation)
- **Threat:** Malicious user signs their own credential using a private key they generated.
- **Mitigation:** The `TrustedIssuerRegistry` explicitly stores `issuerKeyHash`. The `CredentialVerifier` enforces `proof.publicSignals[4] == getIssuerKeyHash(cred.issuer)`.

### 2. Credential Hijacking (CredentialHash spoofing)
- **Threat:** User uses an authentic proof from a different credential.
- **Mitigation:** `proof.publicSignals[0]` is strictly constrained to match the stored `credentialHash` on-chain.

### 3. Replay Attacks
- **Threat:** User submits the exact same proof multiple times.
- **Limitation (V2 Roadmap):** Currently, the script explicitly documents that replay attacks succeed on the contract level because `NullifierRegistry` is not yet implemented. The `nullifier` is safely computed in the circuit (`publicSignals[3]`), bridging perfectly to the future V3 upgrade.

### 4. Circuit Vulnerabilities
- The circuit uses 5012 constraints, safely constraining the 64-bit bounds on timestamps using `GreaterEqThan(64)` preventing overflow attacks on standard Unix timestamps.
