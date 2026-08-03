import { expect } from "chai";
import { network } from "hardhat";
import type { IdentityRegistry }      from "../types/ethers-contracts/IdentityRegistry";
import type { DIDRegistry }           from "../types/ethers-contracts/DIDRegistry";
import type { CredentialManager }     from "../types/ethers-contracts/CredentialManager";
import type { SchemaRegistry }        from "../types/ethers-contracts/SchemaRegistry";
import type { TrustedIssuerRegistry } from "../types/ethers-contracts/TrustedIssuerRegistry";
import type { NullifierRegistry }     from "../types/ethers-contracts/NullifierRegistry";
import type { CredentialVerifier }    from "../types/ethers-contracts/CredentialVerifier";

describe("CredentialVerifier (V1.1)", function () {
  let ethers:      Awaited<ReturnType<typeof network.create>>["ethers"];
  let idReg:       IdentityRegistry;
  let didReg:      DIDRegistry;
  let credMgr:     CredentialManager;
  let schemaReg:   SchemaRegistry;
  let issuerReg:   TrustedIssuerRegistry;
  let nullifierReg:NullifierRegistry;
  let verifier:    CredentialVerifier;

  let admin:    Awaited<ReturnType<typeof ethers.getSigner>>;
  let issuer:   Awaited<ReturnType<typeof ethers.getSigner>>; // Election Commission
  let alice:    Awaited<ReturnType<typeof ethers.getSigner>>; // Voter
  let stranger: Awaited<ReturnType<typeof ethers.getSigner>>; // Unknown Issuer

  let ISSUER_ROLE: string;
  let VOTER_ID_SCHEMA_HASH: string;
  let OTHER_SCHEMA_HASH: string;

  const CRED_CID = "QmTestCredentialCid111111111111111111111111111";
  
  beforeEach(async function () {
    ({ ethers } = await network.create());
    [admin, issuer, alice, stranger] = await ethers.getSigners();

    // 1. IdentityRegistry
    const IRFactory = await ethers.getContractFactory("IdentityRegistry");
    idReg = (await IRFactory.deploy(admin.address)) as IdentityRegistry;
    await idReg.waitForDeployment();

    // 2. DIDRegistry
    const DRFactory = await ethers.getContractFactory("DIDRegistry");
    didReg = (await DRFactory.deploy(await idReg.getAddress(), admin.address)) as DIDRegistry;
    await didReg.waitForDeployment();

    // 3. CredentialManager
    const CMFactory = await ethers.getContractFactory("CredentialManager");
    credMgr = (await CMFactory.deploy(await idReg.getAddress(), await didReg.getAddress(), admin.address)) as CredentialManager;
    await credMgr.waitForDeployment();

    // 4. SchemaRegistry
    const SRFactory = await ethers.getContractFactory("SchemaRegistry");
    schemaReg = (await SRFactory.deploy(admin.address)) as SchemaRegistry;
    await schemaReg.waitForDeployment();

    // 5. TrustedIssuerRegistry
    const TIRFactory = await ethers.getContractFactory("TrustedIssuerRegistry");
    issuerReg = (await TIRFactory.deploy(await schemaReg.getAddress(), admin.address)) as TrustedIssuerRegistry;
    await issuerReg.waitForDeployment();

    // 6a. NullifierRegistry — replay-protection store (ADR-002)
    const NRFactory = await ethers.getContractFactory("NullifierRegistry");
    nullifierReg = (await NRFactory.deploy(admin.address)) as NullifierRegistry;
    await nullifierReg.waitForDeployment();

    // 6b. CredentialVerifier — v1.1 constructor: (credMgr, issuerReg, nullifierReg, admin)
    const CVFactory = await ethers.getContractFactory("CredentialVerifier");
    verifier = (await CVFactory.deploy(
      await credMgr.getAddress(),
      await issuerReg.getAddress(),
      await nullifierReg.getAddress(),  // ← NullifierRegistry (ADR-002)
      admin.address                     // ← initialAdmin
    )) as CredentialVerifier;
    await verifier.waitForDeployment();

    // 6c. Grant VERIFIER_ROLE to CredentialVerifier on NullifierRegistry (ADR-002)
    //     Without this, verifyCredential() reverts at markUsed() on every valid proof.
    const VERIFIER_ROLE = await nullifierReg.VERIFIER_ROLE();
    await nullifierReg.connect(admin).grantRole(VERIFIER_ROLE, await verifier.getAddress());

    ISSUER_ROLE = await credMgr.ISSUER_ROLE();
    VOTER_ID_SCHEMA_HASH = ethers.keccak256(ethers.toUtf8Bytes("VoterIDCard"));
    OTHER_SCHEMA_HASH = ethers.keccak256(ethers.toUtf8Bytes("OtherSchema"));

    // Register Schemas
    await schemaReg.connect(admin).addSchema(VOTER_ID_SCHEMA_HASH, "VoterIDCard");
    await schemaReg.connect(admin).addSchema(OTHER_SCHEMA_HASH, "OtherSchema");

    // Register Issuer for VoterID (with mock issuerKeyHash = 123)
    await issuerReg.connect(admin).addIssuer(issuer.address, "Election Commission", 123, [VOTER_ID_SCHEMA_HASH]);

    // Setup Identities in CredentialManager
    await idReg.connect(issuer).registerIdentity("QmIssuerId");
    await didReg.connect(issuer).createDID("QmIssuerDID");
    await credMgr.connect(admin).grantRole(ISSUER_ROLE, issuer.address);

    await idReg.connect(stranger).registerIdentity("QmStrangerId");
    await didReg.connect(stranger).createDID("QmStrangerDID");
    await credMgr.connect(admin).grantRole(ISSUER_ROLE, stranger.address);

    await idReg.connect(alice).registerIdentity("QmAliceId");
    await didReg.connect(alice).createDID("QmAliceDID");
  });

  async function issueCredential(
    signer: Awaited<ReturnType<typeof ethers.getSigner>>,
    schemaHash: string,
    cid: string = CRED_CID,
    expiresAt: bigint = 0n
  ): Promise<{ credId: string; credHash: string }> {
    const tx = await credMgr.connect(signer).issueCredential(alice.address, schemaHash, cid, expiresAt);
    const receipt = await tx.wait();
    for (const log of receipt!.logs) {
      try {
        const parsed = credMgr.interface.parseLog(log);
        if (parsed?.name === "CredentialIssued") {
          return {
            credId: parsed.args.credentialId as string,
            credHash: ethers.keccak256(ethers.toUtf8Bytes(cid))
          };
        }
      } catch {}
    }
    throw new Error("Failed to get credentialId");
  }

  const SNARK_SCALAR_FIELD = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
  
  function makeProof(
    credHash: string,
    customIssuerKeyHash: bigint = 123n
  ) {
    const credHashMod = BigInt(credHash) % SNARK_SCALAR_FIELD;
    return {
      pA: [0n, 0n] as [bigint, bigint],
      pB: [[0n, 0n], [0n, 0n]] as [[bigint, bigint], [bigint, bigint]],
      pC: [0n, 0n] as [bigint, bigint],
      publicSignals: [
        credHashMod,
        0n,
        0n,
        0n,
        customIssuerKeyHash
      ]
    };
  }

  describe("SchemaRegistry", function () {
    it("allows admin to add and remove schemas", async function () {
      const NEW_SCHEMA = ethers.keccak256(ethers.toUtf8Bytes("New"));
      await schemaReg.connect(admin).addSchema(NEW_SCHEMA, "New");
      expect(await schemaReg.isSchemaValid(NEW_SCHEMA)).to.be.true;

      await schemaReg.connect(admin).removeSchema(NEW_SCHEMA);
      expect(await schemaReg.isSchemaValid(NEW_SCHEMA)).to.be.false;
    });
  });

  describe("TrustedIssuerRegistry", function () {
    it("returns true for registered issuer and schema", async function () {
      expect(await issuerReg.isIssuerTrustedForSchema(issuer.address, VOTER_ID_SCHEMA_HASH)).to.be.true;
    });

    it("returns false for registered issuer but wrong schema", async function () {
      expect(await issuerReg.isIssuerTrustedForSchema(issuer.address, OTHER_SCHEMA_HASH)).to.be.false;
    });

    it("allows admin to update schemas for an issuer", async function () {
      await issuerReg.connect(admin).updateIssuerSchemas(issuer.address, [OTHER_SCHEMA_HASH]);
      expect(await issuerReg.isIssuerTrustedForSchema(issuer.address, VOTER_ID_SCHEMA_HASH)).to.be.false;
      expect(await issuerReg.isIssuerTrustedForSchema(issuer.address, OTHER_SCHEMA_HASH)).to.be.true;
    });
  });

  describe("CredentialVerifier.verifyCredential()", function () {
    // ── Happy-path ────────────────────────────────────────────────────────────
    // All 8 pre-checks pass (Steps 1–8): credential is active, not expired,
    // issuer is trusted, credential hash matches, issuer key hash matches,
    // nullifier is unused.
    // No Groth16Verifier is wired in unit tests (setVerifier never called),
    // so the pipeline correctly halts at Step 9 with "VerifierNotSet".
    // This is the deepest the pipeline can advance without a real ZK proof.
    it("reaches Step 9 (VerifierNotSet) when all pre-checks pass — pipeline is wired correctly", async function () {
      const { credId, credHash } = await issueCredential(issuer, VOTER_ID_SCHEMA_HASH);
      const proof = makeProof(credHash);

      await expect(verifier.connect(alice).verifyCredential(credId, proof))
        .to.emit(verifier, "ProofRejected")
        .withArgs(credId, alice.address, "VerifierNotSet");
    });

    // ── Step 1 guard note ─────────────────────────────────────────────────────
    // The Proof struct declares `uint256[5] publicSignals` (fixed-size array).
    // The ABI encoder always encodes exactly 5 elements; a zero-element JS array
    // cannot encode to uint256[5]. Step 1's length check is therefore unreachable
    // via the typed ABI and is an on-chain defence-in-depth guard for raw callers.
    // It is intentionally not covered by this test suite.

    it("returns false if publicSignals[0] does not match credentialHash", async function () {
      const { credId } = await issueCredential(issuer, VOTER_ID_SCHEMA_HASH);
      const badProof = makeProof(ethers.keccak256(ethers.toUtf8Bytes("WrongHash")));

      await expect(verifier.connect(alice).verifyCredential(credId, badProof))
        .to.emit(verifier, "ProofRejected")
        .withArgs(credId, alice.address, "CredentialHashMismatch");
    });

    it("returns false if publicSignals[4] does not match issuerKeyHash", async function () {
      const { credId, credHash } = await issueCredential(issuer, VOTER_ID_SCHEMA_HASH);
      // Supply wrong issuerKeyHash (999 instead of 123)
      const badProof = makeProof(credHash, 999n);

      await expect(verifier.connect(alice).verifyCredential(credId, badProof))
        .to.emit(verifier, "ProofRejected")
        .withArgs(credId, alice.address, "InvalidIssuerKeyHash");
    });

    it("returns false if credential is Revoked", async function () {
      const { credId, credHash } = await issueCredential(issuer, VOTER_ID_SCHEMA_HASH);
      await credMgr.connect(issuer).revokeCredential(credId);
      const proof = makeProof(credHash);

      await expect(verifier.connect(alice).verifyCredential(credId, proof))
        .to.emit(verifier, "ProofRejected")
        .withArgs(credId, alice.address, "CredentialNotActive");
    });

    it("returns false if issuer is untrusted", async function () {
      const { credId, credHash } = await issueCredential(stranger, VOTER_ID_SCHEMA_HASH);
      const proof = makeProof(credHash);

      await expect(verifier.connect(alice).verifyCredential(credId, proof))
        .to.emit(verifier, "ProofRejected")
        .withArgs(credId, alice.address, "UntrustedIssuerOrSchema");
    });

    it("returns false if issuer is trusted but not for this schema", async function () {
      const { credId, credHash } = await issueCredential(issuer, OTHER_SCHEMA_HASH);
      const proof = makeProof(credHash);

      await expect(verifier.connect(alice).verifyCredential(credId, proof))
        .to.emit(verifier, "ProofRejected")
        .withArgs(credId, alice.address, "UntrustedIssuerOrSchema");
    });

    it("returns false if credential does not exist", async function () {
      const fakeId = "0x" + "bb".repeat(32);
      const proof = makeProof(ethers.keccak256(ethers.toUtf8Bytes("Anything")));

      await expect(verifier.connect(alice).verifyCredential(fakeId, proof))
        .to.emit(verifier, "ProofRejected")
        .withArgs(fakeId, alice.address, "CredentialNotFound");
    });

    // ── Step 4: Expiry enforcement ─────────────────────────────────────────────
    // Issue a credential with a 60-second TTL. Advance the EVM clock past it.
    // The pipeline must reject at Step 4 before reaching issuer trust or proof.
    it("returns false if credential has expired (CredentialExpired)", async function () {
      // Set expiresAt 60 s into the future relative to current block.
      const latestBlock = await ethers.provider.getBlock("latest");
      const expiresAt = BigInt(latestBlock!.timestamp) + 60n;

      const { credId, credHash } = await issueCredential(
        issuer, VOTER_ID_SCHEMA_HASH, CRED_CID, expiresAt
      );
      const proof = makeProof(credHash);

      // Advance EVM time by 120 s (well past the 60 s TTL) and mine a block.
      await ethers.provider.send("evm_increaseTime", [120]);
      await ethers.provider.send("evm_mine", []);

      await expect(verifier.connect(alice).verifyCredential(credId, proof))
        .to.emit(verifier, "ProofRejected")
        .withArgs(credId, alice.address, "CredentialExpired");
    });

    // ── Step 8: Nullifier replay protection ───────────────────────────────────
    // makeProof() sets publicSignals[3] = 0n as the nullifier.
    // We mark that nullifier used directly on NullifierRegistry (granting
    // VERIFIER_ROLE to admin in this test) to simulate a prior successful
    // verification, then confirm a second call with the same nullifier is
    // blocked at Step 8 before Step 9 (verifier check) is reached.
    it("returns false on nullifier replay — second use emits NullifierAlreadyUsed", async function () {
      const { credId, credHash } = await issueCredential(issuer, VOTER_ID_SCHEMA_HASH);
      const proof = makeProof(credHash);

      // publicSignals[3] = 0n — the nullifier in every makeProof() call.
      const NULLIFIER = proof.publicSignals[3]; // 0n

      // Grant VERIFIER_ROLE to admin so we can call markUsed() directly,
      // simulating what Step 10 does after a real Groth16 proof passes.
      const VERIFIER_ROLE = await nullifierReg.VERIFIER_ROLE();
      await nullifierReg.connect(admin).grantRole(VERIFIER_ROLE, admin.address);
      await nullifierReg.connect(admin).markUsed(NULLIFIER);

      // The nullifier is now "spent" — Step 8 must fire before Step 9.
      await expect(verifier.connect(alice).verifyCredential(credId, proof))
        .to.emit(verifier, "ProofRejected")
        .withArgs(credId, alice.address, "NullifierAlreadyUsed");
    });

  });
});


