import { ethers } from 'ethers';
import { SchemaRegistryABI } from '../config/abis';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';

export class SchemaService {
  private provider: any;
  private contract: ethers.Contract;

  constructor(provider: any) {
    this.provider = provider;
    this.contract = new ethers.Contract(
      DEPLOYED_ADDRESSES.schemaRegistry,
      SchemaRegistryABI,
      provider
    );
  }

  async getSchema(schemaHash: bigint) {
    return await this.contract.getSchema(schemaHash);
  }

  async registerSchema(schemaHash: string, schemaName: string) {
    const signer = await this.provider.getSigner();
    const connectedContract = this.contract.connect(signer) as ethers.Contract;
    const hashBytes32 = ethers.zeroPadValue(ethers.toBeHex(BigInt(schemaHash)), 32);
    return connectedContract.addSchema(hashBytes32, schemaName);
  }
}
