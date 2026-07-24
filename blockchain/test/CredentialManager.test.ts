/**
 * @file   CredentialManager.test.ts
 * @notice Full test suite for CredentialManager.sol
 *
 * Contract surface tested:
 *   issueCredential(subject, schemaHash, credentialCid, expiresAt)
 *   revokeCredential(credentialId)
 *   getCredential(credentialId)
 *   isCredentialValid(credentialId)
 *   getCredentialsBySubject(subject, offset, limit)
 *   ISSUER_ROLE + CREDENTIAL_ADMIN_ROLE access control
 *
 * Run:  npx hardhat test test/CredentialManager.test.ts
 */

import { expect } from "chai";
import { network } from "hardhat";
import type { IdentityRegistry } from "../types/ethers-contracts/IdentityRegistry.js";
import type { DIDRegistry }       from "../types/ethers-contracts/DIDRegistry.js";
import type { CredentialManager } from "../types/ethers-contracts/CredentialManager.js";

// ──────────────────────────────────────────────────────────────────────────────
// Test data
// ──────────────────────────────────────────────────────────────────────────────

const ID_CID_ALICE  = "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco";
const DID_CID_ALICE = "QmAliceDIDDoc111111111111111111111111111111111111";
const ID_CID_ISSUER = "QmIssuerIdentityDocCid22222222222222222222222222";
const DID_CID_ISSUER = "QmIssuerDIDDoc333333333333333333333333333333333333";
const CRED_CID      = "QmCredentialDocumentCidOnIPFS444444444444444444444";
const CRED_CID_2    = "QmCredentialDocumentCid2OnIPFS55555555555555555555";

// ──────────────────────────────────────────────────────────────────────────────
// Suite
// ──────────────────────────────────────────────────────────────────────────────

describe("CredentialManager", function () {

  let ethers:   Awaited<ReturnType<typeof network.create>>["ethers"];
  let idReg:    IdentityRegistry;
  let didReg:   DIDRegistry;
  let credMgr:  CredentialManager;

  let admin:    Awaited<ReturnType<typeof ethers.getSigner>>;
  let issuer:   Awaited<ReturnType<typeof ethers.getSigner>>;  // holds ISSUER_ROLE
  let alice:    Awaited<ReturnType<typeof ethers.getSigner>>;  // credential subject
  let stranger: Awaited<ReturnType<typeof ethers.getSigner>>;

  let ISSUER_ROLE:           string;
  let CREDENTIAL_ADMIN_ROLE: string;
  let SCHEMA_DEGREE:         string;
  let SCHEMA_ID_CARD:        string;

  // helper – issue one credential to alice, return credentialId
  async function issueToAlice(expiresAt = 0n): Promise<string> {
    const tx = await credMgr.connect(issuer).issueCredential(
      alice.address,
      SCHEMA_DEGREE,
      CRED_CID,
      expiresAt
    );
    const receipt = await tx.wait();
    // Extract credentialId from the CredentialIssued event
    const iface = credMgr.interface;
    for (const log of receipt!.logs) {
      try {
        const parsed = iface.parseLog(log);
        if (parsed?.name === "CredentialIssued") {
          return parsed.args.credentialId as string;
        }
      } catch { /* ignore non-matching logs */ }
    }
    throw new Error("CredentialIssued event not found");
  }

  beforeEach(async function () {
    ({ ethers } = await network.create());
    [admin, issuer, alice, stranger] = await ethers.getSigners();

    // 1. Deploy IdentityRegistry
    const IRFactory = await ethers.getContractFactory("IdentityRegistry");
    idReg = (await IRFactory.deploy(admin.address)) as IdentityRegistry;
    await idReg.waitForDeployment();

    // 2. Deploy DIDRegistry
    const DRFactory = await ethers.getContractFactory("DIDRegistry");
    didReg = (await DRFactory.deploy(
      await idReg.getAddress(),
      admin.address
    )) as DIDRegistry;
    await didReg.waitForDeployment();

    // 3. Deploy CredentialManager
    const CMFactory = await ethers.getContractFactory("CredentialManager");
    credMgr = (await CMFactory.deploy(
      await idReg.getAddress(),
      await didReg.getAddress(),
      admin.address
    )) as CredentialManager;
    await credMgr.waitForDeployment();

    ISSUER_ROLE           = await credMgr.ISSUER_ROLE();
    CREDENTIAL_ADMIN_ROLE = await credMgr.CREDENTIAL_ADMIN_ROLE();
    SCHEMA_DEGREE  = ethers.keccak256(ethers.toUtf8Bytes("EducationCredential"));
    SCHEMA_ID_CARD = ethers.keccak256(ethers.toUtf8Bytes("GovernmentIDCard"));

    // 4. Set up issuer: register identity, create DID, grant ISSUER_ROLE
    await idReg.connect(issuer).registerIdentity(ID_CID_ISSUER);
    await didReg.connect(issuer).createDID(DID_CID_ISSUER);
    await credMgr.connect(admin).grantRole(ISSUER_ROLE, issuer.address);

    // 5. Set up alice (subject): register identity and create DID
    await idReg.connect(alice).registerIdentity(ID_CID_ALICE);
    await didReg.connect(alice).createDID(DID_CID_ALICE);
  });

  // ===========================================================================
  //  issueCredential()
  // ===========================================================================

  describe("issueCredential()", function () {

    it("issues a credential and emits CredentialIssued", async function () {
      await expect(
        credMgr.connect(issuer).issueCredential(
          alice.address, SCHEMA_DEGREE, CRED_CID, 0n
        )
      ).to.emit(credMgr, "CredentialIssued")
        .withArgs(
          (id: string) => id !== "0x" + "0".repeat(64), // credentialId non-zero
          issuer.address,
          alice.address,
          SCHEMA_DEGREE,
          CRED_CID,
          0n,                                           // expiresAt = 0 (no expiry)
          (ts: bigint) => ts > 0n
        );
    });

    it("returns a non-zero credentialId", async function () {
      const credId = await issueToAlice();
      expect(credId).to.not.equal("0x" + "0".repeat(64));
    });

    it("stores issuer, subject, status=Active, schemaHash, credentialHash correctly", async function () {
      const credId = await issueToAlice();
      const cred = await credMgr.getCredential(credId);

      expect(cred.issuer).to.equal(issuer.address);
      expect(cred.subject).to.equal(alice.address);
      expect(cred.status).to.equal(0); // CredentialStatus.Active
      expect(cred.schemaHash).to.equal(SCHEMA_DEGREE);
      expect(cred.expiresAt).to.equal(0n);
      expect(cred.credentialHash).to.equal(
        ethers.keccak256(ethers.toUtf8Bytes(CRED_CID))
      );
    });

    it("issues two credentials for the same subject and creates unique IDs", async function () {
      const id1 = await issueToAlice();
      const id2 = await credMgr.connect(issuer)
        .issueCredential(alice.address, SCHEMA_ID_CARD, CRED_CID_2, 0n)
        .then(async tx => {
          const receipt = await tx.wait();
          const parsed = credMgr.interface.parseLog(receipt!.logs[0])!;
          return parsed.args.credentialId as string;
        });
      expect(id1).to.not.equal(id2);
    });

    it("reverts IssuerNotEligible when caller lacks ISSUER_ROLE", async function () {
      await expect(
        credMgr.connect(stranger).issueCredential(alice.address, SCHEMA_DEGREE, CRED_CID, 0n)
      ).to.be.revertedWithCustomError(credMgr, "IssuerNotEligible")
        .withArgs(stranger.address);
    });

    it("reverts IssuerNotEligible when issuer's identity is Suspended", async function () {
      await idReg.connect(admin).updateStatus(issuer.address, 1); // Suspend issuer
      await expect(
        credMgr.connect(issuer).issueCredential(alice.address, SCHEMA_DEGREE, CRED_CID, 0n)
      ).to.be.revertedWithCustomError(credMgr, "IssuerNotEligible")
        .withArgs(issuer.address);
    });

    it("reverts SubjectNotEligible when subject has no active DID", async function () {
      await expect(
        credMgr.connect(issuer).issueCredential(stranger.address, SCHEMA_DEGREE, CRED_CID, 0n)
      ).to.be.revertedWithCustomError(credMgr, "SubjectNotEligible")
        .withArgs(stranger.address);
    });

    it("reverts SubjectNotEligible when subject's identity is Suspended", async function () {
      await idReg.connect(admin).updateStatus(alice.address, 1); // Suspend alice
      await expect(
        credMgr.connect(issuer).issueCredential(alice.address, SCHEMA_DEGREE, CRED_CID, 0n)
      ).to.be.revertedWithCustomError(credMgr, "SubjectNotEligible")
        .withArgs(alice.address);
    });

    it("reverts ZeroSchemaHash when schemaHash is bytes32(0)", async function () {
      await expect(
        credMgr.connect(issuer).issueCredential(alice.address, "0x" + "0".repeat(64), CRED_CID, 0n)
      ).to.be.revertedWithCustomError(credMgr, "ZeroSchemaHash");
    });

    it("reverts EmptyCredentialCid when credentialCid is empty string", async function () {
      await expect(
        credMgr.connect(issuer).issueCredential(alice.address, SCHEMA_DEGREE, "", 0n)
      ).to.be.revertedWithCustomError(credMgr, "EmptyCredentialCid");
    });

    it("reverts ExpiryInThePast when expiresAt is a past timestamp", async function () {
      const pastTimestamp = 1n; // Far in the past
      await expect(
        credMgr.connect(issuer).issueCredential(alice.address, SCHEMA_DEGREE, CRED_CID, pastTimestamp)
      ).to.be.revertedWithCustomError(credMgr, "ExpiryInThePast");
    });

    it("accepts expiresAt=0 (never expires)", async function () {
      await expect(
        credMgr.connect(issuer).issueCredential(alice.address, SCHEMA_DEGREE, CRED_CID, 0n)
      ).to.emit(credMgr, "CredentialIssued");
    });

    it("accepts a future expiresAt timestamp", async function () {
      const future = BigInt(Math.floor(Date.now() / 1000) + 86400); // 1 day from now
      await expect(
        credMgr.connect(issuer).issueCredential(alice.address, SCHEMA_DEGREE, CRED_CID, future)
      ).to.emit(credMgr, "CredentialIssued");
    });

  });

  // ===========================================================================
  //  revokeCredential()
  // ===========================================================================

  describe("revokeCredential()", function () {

    let credId: string;

    beforeEach(async function () {
      credId = await issueToAlice();
    });

    it("issuer can revoke their own credential; emits CredentialRevoked", async function () {
      await expect(credMgr.connect(issuer).revokeCredential(credId))
        .to.emit(credMgr, "CredentialRevoked")
        .withArgs(credId, issuer.address, (ts: bigint) => ts > 0n);

      const cred = await credMgr.getCredential(credId);
      expect(cred.status).to.equal(1); // Revoked
    });

    it("CREDENTIAL_ADMIN_ROLE can force-revoke any credential", async function () {
      // admin already has CREDENTIAL_ADMIN_ROLE from constructor
      await expect(credMgr.connect(admin).revokeCredential(credId))
        .to.emit(credMgr, "CredentialRevoked")
        .withArgs(credId, admin.address, (ts: bigint) => ts > 0n);
    });

    it("reverts NotCredentialIssuer when stranger tries to revoke", async function () {
      await expect(credMgr.connect(stranger).revokeCredential(credId))
        .to.be.revertedWithCustomError(credMgr, "NotCredentialIssuer")
        .withArgs(credId, stranger.address, issuer.address);
    });

    it("reverts NotCredentialIssuer when alice (subject, not issuer) tries to revoke", async function () {
      await expect(credMgr.connect(alice).revokeCredential(credId))
        .to.be.revertedWithCustomError(credMgr, "NotCredentialIssuer");
    });

    it("reverts CredentialAlreadyRevoked on a second revoke", async function () {
      await credMgr.connect(issuer).revokeCredential(credId);
      await expect(credMgr.connect(issuer).revokeCredential(credId))
        .to.be.revertedWithCustomError(credMgr, "CredentialAlreadyRevoked")
        .withArgs(credId);
    });

    it("reverts CredentialNotFound for an unknown credentialId", async function () {
      const fakeId = "0x" + "ab".repeat(32);
      await expect(credMgr.connect(issuer).revokeCredential(fakeId))
        .to.be.revertedWithCustomError(credMgr, "CredentialNotFound")
        .withArgs(fakeId);
    });

  });

  // ===========================================================================
  //  getCredential()
  // ===========================================================================

  describe("getCredential()", function () {

    it("returns the full credential struct", async function () {
      const credId = await issueToAlice();
      const cred = await credMgr.getCredential(credId);

      expect(cred.issuer).to.equal(issuer.address);
      expect(cred.subject).to.equal(alice.address);
      expect(cred.schemaHash).to.equal(SCHEMA_DEGREE);
      expect(cred.status).to.equal(0);
    });

    it("is publicly readable by any caller", async function () {
      const credId = await issueToAlice();
      const cred = await credMgr.connect(stranger).getCredential(credId);
      expect(cred.issuer).to.equal(issuer.address);
    });

    it("reverts CredentialNotFound for an unknown ID", async function () {
      const fakeId = "0x" + "de".repeat(32);
      await expect(credMgr.getCredential(fakeId))
        .to.be.revertedWithCustomError(credMgr, "CredentialNotFound")
        .withArgs(fakeId);
    });

  });

  // ===========================================================================
  //  isCredentialValid()
  // ===========================================================================

  describe("isCredentialValid()", function () {

    it("returns true for a freshly issued non-expired Active credential", async function () {
      const credId = await issueToAlice();
      expect(await credMgr.isCredentialValid(credId)).to.be.true;
    });

    it("returns false for an unknown credentialId (no revert)", async function () {
      const fakeId = "0x" + "cc".repeat(32);
      expect(await credMgr.isCredentialValid(fakeId)).to.be.false;
    });

    it("returns false after credential is revoked", async function () {
      const credId = await issueToAlice();
      await credMgr.connect(issuer).revokeCredential(credId);
      expect(await credMgr.isCredentialValid(credId)).to.be.false;
    });

    it("returns false when subject identity is Suspended (Assumption L)", async function () {
      const credId = await issueToAlice();
      await idReg.connect(admin).updateStatus(alice.address, 1); // Suspend
      expect(await credMgr.isCredentialValid(credId)).to.be.false;
    });

    it("returns false when subject identity is Revoked", async function () {
      const credId = await issueToAlice();
      await idReg.connect(admin).updateStatus(alice.address, 2); // Revoke
      expect(await credMgr.isCredentialValid(credId)).to.be.false;
    });

    it("returns false when subject DID is deactivated", async function () {
      const credId = await issueToAlice();
      await didReg.connect(alice).deactivateDID(alice.address);
      expect(await credMgr.isCredentialValid(credId)).to.be.false;
    });

    it("returns true again after subject identity is re-activated", async function () {
      const credId = await issueToAlice();
      await idReg.connect(admin).updateStatus(alice.address, 1); // Suspend
      expect(await credMgr.isCredentialValid(credId)).to.be.false;
      await idReg.connect(admin).updateStatus(alice.address, 0); // Re-activate
      expect(await credMgr.isCredentialValid(credId)).to.be.true;
    });

  });

  // ===========================================================================
  //  getCredentialsBySubject()
  // ===========================================================================

  describe("getCredentialsBySubject()", function () {

    it("returns empty array before any credentials are issued", async function () {
      const ids = await credMgr.getCredentialsBySubject(alice.address, 0, 10);
      expect(ids).to.have.length(0);
    });

    it("returns all credential IDs for a subject with 3 credentials", async function () {
      const id1 = await issueToAlice();
      const id2 = await credMgr.connect(issuer)
        .issueCredential(alice.address, SCHEMA_ID_CARD, CRED_CID_2, 0n)
        .then(tx => tx.wait())
        .then(r => credMgr.interface.parseLog(r!.logs[0])!.args.credentialId as string);
      const id3 = await credMgr.connect(issuer)
        .issueCredential(alice.address, SCHEMA_DEGREE, CRED_CID_2, 0n)
        .then(tx => tx.wait())
        .then(r => credMgr.interface.parseLog(r!.logs[0])!.args.credentialId as string);

      const ids = await credMgr.getCredentialsBySubject(alice.address, 0, 100);
      expect(ids).to.deep.include(id1);
      expect(ids).to.deep.include(id2);
      expect(ids).to.deep.include(id3);
      expect(ids).to.have.length(3);
    });

    it("respects offset and limit for pagination", async function () {
      await issueToAlice();
      await issueToAlice();
      await issueToAlice();

      const page1 = await credMgr.getCredentialsBySubject(alice.address, 0, 2);
      const page2 = await credMgr.getCredentialsBySubject(alice.address, 2, 2);

      expect(page1).to.have.length(2);
      expect(page2).to.have.length(1);
    });

    it("returns empty array when offset >= total count", async function () {
      await issueToAlice();
      const ids = await credMgr.getCredentialsBySubject(alice.address, 100, 10);
      expect(ids).to.have.length(0);
    });

    it("reverts LimitExceeded when limit > 100", async function () {
      await expect(
        credMgr.getCredentialsBySubject(alice.address, 0, 101)
      ).to.be.revertedWithCustomError(credMgr, "LimitExceeded")
        .withArgs(101n, 100n);
    });

    it("revoked credentials still appear in the subject's list (flagged Revoked)", async function () {
      const credId = await issueToAlice();
      await credMgr.connect(issuer).revokeCredential(credId);

      const ids = await credMgr.getCredentialsBySubject(alice.address, 0, 10);
      expect(ids).to.include(credId);

      const cred = await credMgr.getCredential(credId);
      expect(cred.status).to.equal(1); // Revoked
    });

  });

  // ===========================================================================
  //  Role management
  // ===========================================================================

  describe("Role management", function () {

    it("admin holds CREDENTIAL_ADMIN_ROLE from deployment", async function () {
      expect(await credMgr.hasRole(CREDENTIAL_ADMIN_ROLE, admin.address)).to.be.true;
    });

    it("admin can grant ISSUER_ROLE to a new address", async function () {
      expect(await credMgr.hasRole(ISSUER_ROLE, stranger.address)).to.be.false;
      await credMgr.connect(admin).grantRole(ISSUER_ROLE, stranger.address);
      expect(await credMgr.hasRole(ISSUER_ROLE, stranger.address)).to.be.true;
    });

    it("admin can revoke ISSUER_ROLE", async function () {
      await credMgr.connect(admin).revokeRole(ISSUER_ROLE, issuer.address);
      expect(await credMgr.hasRole(ISSUER_ROLE, issuer.address)).to.be.false;

      // Issuer can no longer issue credentials
      await expect(
        credMgr.connect(issuer).issueCredential(alice.address, SCHEMA_DEGREE, CRED_CID, 0n)
      ).to.be.revertedWithCustomError(credMgr, "IssuerNotEligible");
    });

    it("non-admin cannot grant roles", async function () {
      await expect(
        credMgr.connect(stranger).grantRole(ISSUER_ROLE, stranger.address)
      ).to.be.revertedWithCustomError(credMgr, "AccessControlUnauthorizedAccount");
    });

  });

});
