import { ethers } from 'ethers';
import { IdentityRegistryABI } from '../config/abis';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';
import { withRpcCache } from '../lib/rpcCache';

const contractCache = new Map<string, ethers.Contract>();

export class IdentityService {
  private provider: any;
  private contract: ethers.Contract;

  constructor(provider: any) {
    this.provider = provider;
    
    // Use provider's network chainId or a default if unavailable to key the cache
    // Actually, provider instance cache is enough, but caching by address is safe
    const cacheKey = `IdentityRegistry_${DEPLOYED_ADDRESSES.identityRegistry}`;
    if (!contractCache.has(cacheKey)) {
      contractCache.set(cacheKey, new ethers.Contract(
        DEPLOYED_ADDRESSES.identityRegistry,
        IdentityRegistryABI,
        provider
      ));
    }
    this.contract = contractCache.get(cacheKey)!.connect(provider) as ethers.Contract;
  }

  async registerIdentity() {
    const signer = await this.provider.getSigner();
    const connectedContract = this.contract.connect(signer) as ethers.Contract;
    const address = await signer.getAddress();
    return connectedContract.registerIdentity(address);
  }

  async getIdentityStatus(address: string): Promise<bigint> {
    return withRpcCache(`identity_${address}`, async () => {
      try {
        const summary = await this.contract.getWalletStatusSummary(address);
        if (!summary.exists) {
          return BigInt(0); // 0 = NOT REGISTERED in frontend
        }
        if (Number(summary.status) === 0) return BigInt(2); // Active
        if (Number(summary.status) === 1) return BigInt(3); // Suspended
        if (Number(summary.status) === 2) return BigInt(4); // Revoked
        
        return BigInt(0);
      } catch (error) {
        return BigInt(0);
      }
    });
  }
}
