import { ethers } from 'ethers';
import { CredentialVerifierABI } from '../config/abis';
import { DEPLOYED_ADDRESSES } from '../config/deployedAddresses';

export class VerificationService {
  private provider: any;
  private contract: ethers.Contract;

  constructor(provider: any) {
    this.provider = provider;
    this.contract = new ethers.Contract(
      DEPLOYED_ADDRESSES.credentialVerifier,
      CredentialVerifierABI,
      provider
    );
  }

  /**
   * Verifies a ZK proof on-chain
   */
  async verifyCredential(credentialId: string, formattedProof: any) {
    const signer = await this.provider.getSigner();
    const connectedContract = this.contract.connect(signer) as ethers.Contract;
    
    // We cannot use staticCall here because verifyCredential modifies state (NullifierRegistry.markUsed).
    // A staticCall on a state-modifying function will fail with an empty revert (translated by ethers as require(false)).

    return connectedContract.verifyCredential(credentialId, formattedProof);
  }
}
