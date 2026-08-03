# Deployment Guide

## Prerequisites
- Node.js (v18+)
- Hardhat
- Circom Compiler (v2.x)

## 1. Installation
```bash
git clone <repo-url>
cd blockchain
npm install
npm install -g snarkjs
```

## 2. Compile Circuits
Ensure you have `circom.exe` or `circom` binary available.
```bash
circom circuits/voter_id.circom --r1cs --wasm --sym
```

## 3. Trusted Setup & Verifier Generation
```bash
npx snarkjs powersoftau new bn128 13 pot13_0000.ptau -v
npx snarkjs powersoftau contribute pot13_0000.ptau pot13_0001.ptau --name="First" -v
npx snarkjs powersoftau prepare phase2 pot13_0001.ptau pot13_final.ptau -v
npx snarkjs groth16 setup voter_id.r1cs pot13_final.ptau voter_id_0000.zkey
npx snarkjs zkey contribute voter_id_0000.zkey voter_id_final.zkey --name="Second" -v
npx snarkjs zkey export verificationkey voter_id_final.zkey verification_key.json
npx snarkjs zkey export solidityverifier voter_id_final.zkey contracts/Verifier.sol
```

## 4. Contract Deployment
Run the automated deployment script which bootstraps schemas and issuers:
```bash
npx hardhat run scripts/deploy-full.ts --network localhost
```
