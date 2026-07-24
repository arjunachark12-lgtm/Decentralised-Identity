# Deployment Guide

This guide explains how to deploy the Decentralized Identity System to the Ethereum Sepolia testnet using Hardhat Ignition.

## ⚠️ Security First
- **NEVER** commit your `.env` file to version control.
- **NEVER** commit real private keys or API keys.
- This project is configured to use environment variables specifically to keep secrets safe.

## Prerequisites
1. **Node.js**: Ensure Node.js (v18+) is installed.
2. **Sepolia ETH**: You need testnet ETH to pay for gas. You can get some from [Alchemy Sepolia Faucet](https://sepoliafaucet.com/).
3. **Alchemy Account**: For the RPC URL.
4. **Etherscan Account**: For contract verification.

## 1. Setup Your Environment

First, install dependencies:
```bash
npm install
```

Copy the example environment file to create your local `.env`:
```bash
cp .env.example .env
```

Open `.env` and fill in your credentials:
- `PRIVATE_KEY`: The private key of your deployment wallet (without the `0x` prefix).
- `ALCHEMY_API_URL`: Your Alchemy Sepolia RPC URL (e.g., `https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY`).
- `ETHERSCAN_API_KEY`: Your Etherscan API key for contract verification.

## 2. Compile the Contracts

Run the compiler to ensure everything is up to date:
```bash
npx hardhat compile
```
You should see output indicating successful compilation with 0 errors.

## 3. Deploy to Sepolia

The `IdentitySystem.ts` Ignition module handles deploying all three core contracts and setting up their dependencies automatically.

Run the deployment command:
```bash
npx hardhat ignition deploy ignition/modules/IdentitySystem.ts --network sepolia
```

You will be prompted to confirm the deployment. Type `y` and press Enter.

**Note:** The module will automatically use the wallet associated with your `PRIVATE_KEY` as the initial admin for the system.

## 4. Verify Contracts on Etherscan

You can verify the contracts during deployment by adding the `--verify` flag, or you can verify them after deployment using:

```bash
npx hardhat ignition verify sepolia-deployment-id
```
*(Replace `sepolia-deployment-id` with the actual ID from your `ignition/deployments` folder).*

## Troubleshooting / Common Errors

- **`ZeroAddress()` Revert**: This occurs if the `initialAdmin` is set to `0x0000000000000000000000000000000000000000`. The Ignition module is currently configured to automatically read your deployer address (`m.getAccount(0)`) to prevent this. Ensure your `.env` is properly loaded.
- **Insufficient Funds**: Your deployment wallet needs Sepolia ETH. Check your balance or use a faucet.
- **Connection Errors**: Double-check your `ALCHEMY_API_URL`. It must be the full URL, not just the API key.
- **Verification Fails**: Ensure your `ETHERSCAN_API_KEY` is correct.

## Advanced: Multisig Deployment

If you need to deploy the system with a multisig wallet as the `initialAdmin` instead of your deployment wallet, you can override the parameter without modifying the module:

1. Update `ignition/parameters.json` with the multisig address.
2. Run the deployment passing the parameters file:
   ```bash
   npx hardhat ignition deploy ignition/modules/IdentitySystem.ts --network sepolia --parameters ./ignition/parameters.json
   ```
