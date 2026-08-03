import { ethers } from 'ethers';
import { DIDRegistryABI } from '../config/abis';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';
import { withRpcCache } from '../lib/rpcCache';

export interface DIDDocument {
  controller: string;
  deactivated: boolean;
  createdAt: number;
  updatedAt: number;
  docHash: string;
}

const contractCache = new Map<string, ethers.Contract>();

export class DIDService {
  private provider: any;
  private contract: ethers.Contract;

  constructor(provider: any) {
    this.provider = provider;
    const cacheKey = `DIDRegistry_${DEPLOYED_ADDRESSES.didRegistry}`;
    if (!contractCache.has(cacheKey)) {
      contractCache.set(cacheKey, new ethers.Contract(
        DEPLOYED_ADDRESSES.didRegistry,
        DIDRegistryABI,
        provider
      ));
    }
    this.contract = contractCache.get(cacheKey)!.connect(provider) as ethers.Contract;
  }

  async createDID(didDocCid: string = "mock-cid-for-phase-3") {
    const signer = await this.provider.getSigner();
    const connectedContract = this.contract.connect(signer) as ethers.Contract;
    return connectedContract.createDID(didDocCid);
  }

  async resolveDID(address: string): Promise<DIDDocument | null> {
    return withRpcCache(`resolveDID_${address}`, async () => {
      try {
        const doc = await this.contract.resolveDID(address);
        return {
          controller: doc.controller,
          deactivated: doc.deactivated,
          createdAt: Number(doc.createdAt),
          updatedAt: Number(doc.updatedAt),
          docHash: doc.docHash,
        };
      } catch (e) {
        return null;
      }
    });
  }

  async getDIDString(address: string): Promise<string> {
    return withRpcCache(`didString_${address}`, async () => {
      try {
        return await this.contract.toDIDString(address);
      } catch (e) {
        return "";
      }
    });
  }

  async isDIDActive(address: string): Promise<boolean> {
    return withRpcCache(`isActive_${address}`, async () => {
      try {
        return await this.contract.isDIDActive(address);
      } catch (e) {
        return false;
      }
    });
  }

  async deactivateDID(address: string) {
    const signer = await this.provider.getSigner();
    const connectedContract = this.contract.connect(signer) as ethers.Contract;
    return connectedContract.deactivateDID(address);
  }
}
