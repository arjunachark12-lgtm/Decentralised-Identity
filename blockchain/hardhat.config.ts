import * as dotenv from "dotenv";
import hardhatToolboxMochaEthersPlugin from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { configVariable, defineConfig } from "hardhat/config";

// Load environment variables from .env file into process.env
dotenv.config();

// Validate required environment variables for Sepolia deployment
const alchemyApiUrl = process.env.ALCHEMY_API_URL;
const privateKey = process.env.PRIVATE_KEY;
const etherscanApiKey = process.env.ETHERSCAN_API_KEY;

if (alchemyApiUrl !== undefined && alchemyApiUrl.trim() === "") {
  throw new Error(
    "ALCHEMY_API_URL is set but empty. Please provide a valid Alchemy RPC URL in your .env file."
  );
}

if (privateKey !== undefined && privateKey.trim() === "") {
  throw new Error(
    "PRIVATE_KEY is set but empty. Please provide a valid deployment wallet private key in your .env file."
  );
}

export default defineConfig({
  plugins: [hardhatToolboxMochaEthersPlugin],

  solidity: {
    profiles: {
      default: {
        version: "0.8.28",
      },
      production: {
        version: "0.8.28",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },

  networks: {
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
    },
    hardhatOp: {
      type: "edr-simulated",
      chainType: "op",
    },
    localhost: {
      type: "http",
      chainType: "l1",
      url: "http://127.0.0.1:8545",
    },
    sepolia: {
      type: "http",
      chainType: "l1",
      url: alchemyApiUrl ?? configVariable("ALCHEMY_API_URL"),
      accounts: privateKey ? [privateKey] : [configVariable("PRIVATE_KEY")],
      chainId: 11155111,
    },
  },

  // Etherscan verification via @nomicfoundation/hardhat-verify (bundled in toolbox)
  verify: {
    etherscan: {
      apiKey: etherscanApiKey ?? configVariable("ETHERSCAN_API_KEY"),
    },
  },
});
