import { ethers } from 'ethers';
import { TrustedIssuerRegistryABI } from '../config/abis';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';

export class IssuerService {
  private provider: any;
  private contract: ethers.Contract;

  constructor(provider: any) {
    this.provider = provider;
    this.contract = new ethers.Contract(
      DEPLOYED_ADDRESSES.trustedIssuerRegistry,
      TrustedIssuerRegistryABI,
      provider
    );
  }

  async getIssuerKeyHash(issuerAddress: string) {
    return await this.contract.getIssuerKeyHash(issuerAddress);
  }

  async isIssuerTrustedForSchema(issuerAddress: string, schemaHash: bigint) {
    return await this.contract.isIssuerTrustedForSchema(issuerAddress, schemaHash);
  }

  async addIssuer(issuerAddress: string, name: string, issuerKeyHash: string, supportedSchemas: string[]) {
    const signer = await this.provider.getSigner();
    const connectedContract = this.contract.connect(signer) as ethers.Contract;
    return connectedContract.addIssuer(issuerAddress, name, BigInt(issuerKeyHash), supportedSchemas);
  }

  async revokeIssuer(issuerAddress: string) {
    const signer = await this.provider.getSigner();
    const connectedContract = this.contract.connect(signer) as ethers.Contract;
    return connectedContract.removeIssuer(issuerAddress);
  }
}
