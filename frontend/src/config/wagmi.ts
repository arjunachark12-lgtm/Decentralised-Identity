import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { localHardhat } from './networks';
import { sepolia } from 'wagmi/chains';
import { http } from 'wagmi';

export const config = getDefaultConfig({
  appName: 'Decentralized Identity App',
  projectId: 'YOUR_PROJECT_ID', // Replaced with a real project ID in production
  chains: [localHardhat, sepolia],
  transports: {
    [sepolia.id]: http("https://eth-sepolia.g.alchemy.com/v2/vartPB75qkTABaOIATJSi"),
    [localHardhat.id]: http(),
  },
  ssr: true,
});
