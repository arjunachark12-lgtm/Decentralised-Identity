# Decentralized Identity System

This repository contains the smart contracts and deployment modules for the Decentralized Identity System. It is built using **Hardhat v3**, **Solidity**, and **TypeScript**, with deployment orchestrated via **Hardhat Ignition**.

## Project Overview

The project consists of three core contracts that make up the identity ecosystem:
1. `IdentityRegistry`: Core registry managing identities and roles.
2. `DIDRegistry`: Manages Decentralized Identifiers (DIDs) linked to identities.
3. `CredentialManager`: Handles the issuance and verification of verifiable credentials.

## Repository Structure

- `contracts/`: Core Solidity smart contracts.
- `interfaces/`: Solidity interfaces.
- `ignition/modules/`: Hardhat Ignition deployment modules.
- `ignition/parameters.json`: Configuration overrides for deployment (e.g., multisig admins).
- `scripts/`: Utility and interaction scripts.
- `test/`: Mocha/Chai test suite for smart contracts.

## Installation

Clone the repository and install the dependencies:

```bash
npm install
```

## Environment Variables

This project uses `.env` to manage sensitive configuration values. 

Create a `.env` file by copying the provided example:
```bash
cp .env.example .env
```

Your `.env` should contain the following:
- `PRIVATE_KEY`: Your deployment wallet's private key (without `0x`).
- `ALCHEMY_API_URL`: Your full Alchemy RPC URL (e.g., `https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY`).
- `ETHERSCAN_API_KEY`: Your Etherscan API key for contract verification.

**⚠️ WARNING: NEVER commit your `.env` file or expose your private keys!**

## Deployment Steps

For comprehensive deployment instructions, please see [DEPLOYMENT.md](./DEPLOYMENT.md).

### Quick Start (Sepolia Testnet)

1. Ensure `.env` is configured and your wallet has Sepolia ETH.
2. Compile the contracts:
   ```bash
   npx hardhat compile
   ```
3. Deploy using Hardhat Ignition:
   ```bash
   npx hardhat ignition deploy ignition/modules/IdentitySystem.ts --network sepolia
   ```

The Ignition module is configured to automatically use your deployment wallet as the `initialAdmin` for the system.

## Testing

To run the complete test suite:
```bash
npx hardhat test
```
