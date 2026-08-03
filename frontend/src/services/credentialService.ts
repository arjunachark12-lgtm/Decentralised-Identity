import { ethers } from 'ethers';
import { CredentialManagerABI } from '../config/abis';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';
import { withRpcCache } from '../lib/rpcCache';

const contractCache = new Map<string, ethers.Contract>();

export class CredentialService {
  private provider: any;
  private contract: ethers.Contract;

  constructor(provider: any) {
    this.provider = provider;
    const cacheKey = `CredentialManager_${DEPLOYED_ADDRESSES.credentialManager}`;
    if (!contractCache.has(cacheKey)) {
      contractCache.set(cacheKey, new ethers.Contract(
        DEPLOYED_ADDRESSES.credentialManager,
        CredentialManagerABI,
        provider
      ));
    }
    this.contract = contractCache.get(cacheKey)!.connect(provider) as ethers.Contract;
  }

  async getCredentialsBySubject(address: string, offset = 0, limit = 10) {
    return withRpcCache(`credentials_${address}_${offset}_${limit}`, async () => {
      return await this.contract.getCredentialsBySubject(address, offset, limit);
    });
  }

  async getCredential(credentialId: string) {
    return withRpcCache(`credential_${credentialId}`, async () => {
      return await this.contract.getCredential(credentialId);
    });
  }

  // issueCredential requires Issuer Role, handled in admin/issuer dashboard
  async issueCredential(subject: string, schemaHash: string, credentialCid: string, expirationDate = BigInt(0)) {
    const signer = await this.provider.getSigner();
    const connectedContract = this.contract.connect(signer) as ethers.Contract;
    const hashBytes32 = ethers.zeroPadValue(ethers.toBeHex(BigInt(schemaHash)), 32);
    return connectedContract.issueCredential(subject, hashBytes32, credentialCid, expirationDate);
  }

  async grantIssuerRole(issuerAddress: string) {
    const signer = await this.provider.getSigner();
    const connectedContract = this.contract.connect(signer) as ethers.Contract;
    const ISSUER_ROLE = await connectedContract.ISSUER_ROLE();
    return connectedContract.grantRole(ISSUER_ROLE, issuerAddress);
  }
}
