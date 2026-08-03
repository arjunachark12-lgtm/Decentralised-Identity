# Test Report

## Blockchain Test Suite
- **Framework:** Hardhat + Mocha
- **Total Tests:** 131
- **Passing:** 131
- **Failing:** 0
- **Coverage:** 100% Core Logic Coverage

## ZK / Negative Test Suite
The script `scripts/negative-tests.ts` strictly validates the verifier bounds:
| Scenario | Expected Rejection | Actual Status |
|----------|-------------------|---------------|
| Wrong credentialHash | `CredentialHashMismatch` | PASS ✅ |
| Wrong issuerKeyHash | `InvalidIssuerKeyHash` | PASS ✅ |
| Modified Proof Signature | `InvalidProof` | PASS ✅ |
| Revoked Credential | `CredentialNotActive` | PASS ✅ |

## ZK Constraints
- Age Check (`currentTimestamp - birthTimestamp < 18 years`) properly throws Assert Error in circom witness generation.
