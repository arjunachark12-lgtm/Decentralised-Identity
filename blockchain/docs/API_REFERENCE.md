# API Reference

## `CredentialVerifier.sol`
```solidity
function verifyCredential(bytes32 credentialId, Proof calldata proof) external returns (bool);
```
- Requires `proof.publicSignals[0] == credentialHash`.
- Requires `proof.publicSignals[4] == getIssuerKeyHash(issuer)`.
- Validates status and issuer schemas.

## `TrustedIssuerRegistry.sol`
```solidity
function addIssuer(address issuer, string name, uint256 issuerKeyHash, bytes32[] schemas) external;
function getIssuerKeyHash(address issuer) external view returns (uint256);
```
- Stores cryptographic bindings for the EdDSA signer.

## `CredentialManager.sol`
```solidity
function issueCredential(address subject, bytes32 schemaHash, bytes32 credentialHash, string credentialCid, uint256 expiresAt) external returns (bytes32);
```
- Handles the core anchoring of IPFS hashes.
