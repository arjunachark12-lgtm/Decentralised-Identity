/**
 * @file   DIDRegistry.test.ts
 * @notice Full test suite for DIDRegistry.sol
 *
 * Contract surface tested:
 *   createDID(didDocCid)
 *   updateDIDDocument(subject, newDidDocCid)
 *   transferController(subject, newController)
 *   deactivateDID(subject)
 *   resolveDID(subject)
 *   toDIDString(subject)
 *   isDIDActive(subject)
 *   DID_ADMIN_ROLE access control
 *
 * Run:  npx hardhat test test/DIDRegistry.test.ts
 */

import { expect } from "chai";
import { network } from "hardhat";
import type { IdentityRegistry } from "../types/ethers-contracts/IdentityRegistry.js";
import type { DIDRegistry } from "../types/ethers-contracts/DIDRegistry.js";

// ──────────────────────────────────────────────────────────────────────────────
// Test data
// ──────────────────────────────────────────────────────────────────────────────

const ID_CID_ALICE  = "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco";
const DID_CID_ALICE = "QmAliceDIDDocumentCidOnIPFS111111111111111111111";
const DID_CID_ALICE2 = "QmAliceDIDDocumentUpdatedCidOnIPFS222222222222222";
const ID_CID_BOB   = "QmBobIdentityDocumentCidOnIPFS333333333333333333";
const DID_CID_BOB  = "QmBobDIDDocumentCidOnIPFS44444444444444444444444";

// ──────────────────────────────────────────────────────────────────────────────
// Suite
// ──────────────────────────────────────────────────────────────────────────────

describe("DIDRegistry", function () {

  let ethers:   Awaited<ReturnType<typeof network.create>>["ethers"];
  let idReg:    IdentityRegistry;
  let didReg:   DIDRegistry;
  let admin:    Awaited<ReturnType<typeof ethers.getSigner>>;
  let alice:    Awaited<ReturnType<typeof ethers.getSigner>>;
  let bob:      Awaited<ReturnType<typeof ethers.getSigner>>;
  let stranger: Awaited<ReturnType<typeof ethers.getSigner>>;

  let DID_ADMIN_ROLE:        string;
  let REGISTRY_MANAGER_ROLE: string;

  beforeEach(async function () {
    ({ ethers } = await network.create());
    [admin, alice, bob, stranger] = await ethers.getSigners();

    // 1. Deploy IdentityRegistry
    const IRFactory = await ethers.getContractFactory("IdentityRegistry");
    idReg = (await IRFactory.deploy(admin.address)) as IdentityRegistry;
    await idReg.waitForDeployment();

    // 2. Deploy DIDRegistry (depends on IdentityRegistry)
    const DRFactory = await ethers.getContractFactory("DIDRegistry");
    didReg = (await DRFactory.deploy(
      await idReg.getAddress(),
      admin.address
    )) as DIDRegistry;
    await didReg.waitForDeployment();

    DID_ADMIN_ROLE        = await didReg.DID_ADMIN_ROLE();
    REGISTRY_MANAGER_ROLE = await idReg.REGISTRY_MANAGER_ROLE();

    // Register Alice's identity so she's eligible for DID creation
    await idReg.connect(alice).registerIdentity(ID_CID_ALICE);
    // Register Bob's identity
    await idReg.connect(bob).registerIdentity(ID_CID_BOB);
  });

  // ===========================================================================
  //  toDIDString()
  // ===========================================================================

  describe("toDIDString()", function () {

    it("returns a did:ethr: prefixed string", async function () {
      const did = await didReg.toDIDString(alice.address);
      expect(did).to.match(/^did:ethr:0x[0-9a-f]{40}$/);
    });

    it("includes the address in lowercase hex", async function () {
      const did = await didReg.toDIDString(alice.address);
      expect(did).to.equal("did:ethr:" + alice.address.toLowerCase());
    });

    it("is deterministic (pure function, same input → same output)", async function () {
      const a = await didReg.toDIDString(alice.address);
      const b = await didReg.toDIDString(alice.address);
      expect(a).to.equal(b);
    });

    it("produces distinct strings for different addresses", async function () {
      const aDid = await didReg.toDIDString(alice.address);
      const bDid = await didReg.toDIDString(bob.address);
      expect(aDid).to.not.equal(bDid);
    });

  });

  // ===========================================================================
  //  createDID()
  // ===========================================================================

  describe("createDID()", function () {

    it("creates a DID record and emits DIDCreated", async function () {
      const expectedHash = ethers.keccak256(ethers.toUtf8Bytes(DID_CID_ALICE));

      await expect(didReg.connect(alice).createDID(DID_CID_ALICE))
        .to.emit(didReg, "DIDCreated")
        .withArgs(
          alice.address,
          alice.address,     // controller == subject at creation
          expectedHash,
          DID_CID_ALICE,
          (ts: bigint) => ts > 0n
        );
    });

    it("sets controller=subject, deactivated=false, docHash correctly", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      const doc = await didReg.resolveDID(alice.address);

      expect(doc.controller).to.equal(alice.address);
      expect(doc.deactivated).to.be.false;
      expect(doc.docHash).to.equal(
        ethers.keccak256(ethers.toUtf8Bytes(DID_CID_ALICE))
      );
      expect(doc.createdAt).to.equal(doc.updatedAt);
    });

    it("reverts DIDAlreadyExists on a second createDID() call", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      await expect(didReg.connect(alice).createDID(DID_CID_ALICE))
        .to.be.revertedWithCustomError(didReg, "DIDAlreadyExists")
        .withArgs(alice.address);
    });

    it("reverts EmptyDocCid when didDocCid is empty", async function () {
      await expect(didReg.connect(alice).createDID(""))
        .to.be.revertedWithCustomError(didReg, "EmptyDocCid");
    });

    it("reverts IdentityNotEligible for a non-registered wallet", async function () {
      await expect(didReg.connect(stranger).createDID(DID_CID_ALICE))
        .to.be.revertedWithCustomError(didReg, "IdentityNotEligible")
        .withArgs(stranger.address);
    });

    it("reverts IdentityNotEligible for a Suspended identity", async function () {
      // Suspend alice
      await idReg.connect(admin).updateStatus(alice.address, 1);
      await expect(didReg.connect(alice).createDID(DID_CID_ALICE))
        .to.be.revertedWithCustomError(didReg, "IdentityNotEligible")
        .withArgs(alice.address);
    });

    it("allows two independent wallets to each create a DID", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      await didReg.connect(bob).createDID(DID_CID_BOB);

      const aDoc = await didReg.resolveDID(alice.address);
      const bDoc = await didReg.resolveDID(bob.address);

      expect(aDoc.controller).to.equal(alice.address);
      expect(bDoc.controller).to.equal(bob.address);
      expect(aDoc.docHash).to.not.equal(bDoc.docHash);
    });

  });

  // ===========================================================================
  //  updateDIDDocument()
  // ===========================================================================

  describe("updateDIDDocument()", function () {

    beforeEach(async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
    });

    it("replaces docHash, bumps updatedAt, emits DIDDocumentUpdated", async function () {
      const before = await didReg.resolveDID(alice.address);
      const newHash = ethers.keccak256(ethers.toUtf8Bytes(DID_CID_ALICE2));

      await expect(didReg.connect(alice).updateDIDDocument(alice.address, DID_CID_ALICE2))
        .to.emit(didReg, "DIDDocumentUpdated")
        .withArgs(alice.address, before.docHash, newHash, DID_CID_ALICE2, (ts: bigint) => ts > 0n);

      const after = await didReg.resolveDID(alice.address);
      expect(after.docHash).to.equal(newHash);
      expect(after.updatedAt).to.be.gte(before.updatedAt);
    });

    it("reverts DIDNotFound if subject has no DID record", async function () {
      await expect(didReg.connect(bob).updateDIDDocument(bob.address, DID_CID_BOB))
        .to.be.revertedWithCustomError(didReg, "DIDNotFound")
        .withArgs(bob.address);
    });

    it("reverts NotDIDController when caller is not the controller", async function () {
      await expect(didReg.connect(bob).updateDIDDocument(alice.address, DID_CID_ALICE2))
        .to.be.revertedWithCustomError(didReg, "NotDIDController");
    });

    it("reverts DocHashUnchanged when same CID is submitted", async function () {
      await expect(didReg.connect(alice).updateDIDDocument(alice.address, DID_CID_ALICE))
        .to.be.revertedWithCustomError(didReg, "DocHashUnchanged")
        .withArgs(alice.address);
    });

    it("reverts EmptyDocCid on empty string", async function () {
      await expect(didReg.connect(alice).updateDIDDocument(alice.address, ""))
        .to.be.revertedWithCustomError(didReg, "EmptyDocCid");
    });

    it("reverts DIDIsDeactivated if DID was deactivated", async function () {
      await didReg.connect(alice).deactivateDID(alice.address);
      await expect(didReg.connect(alice).updateDIDDocument(alice.address, DID_CID_ALICE2))
        .to.be.revertedWithCustomError(didReg, "DIDIsDeactivated")
        .withArgs(alice.address);
    });

    it("reverts IdentityNotEligible if identity became Suspended after DID creation", async function () {
      await idReg.connect(admin).updateStatus(alice.address, 1); // Suspend
      await expect(didReg.connect(alice).updateDIDDocument(alice.address, DID_CID_ALICE2))
        .to.be.revertedWithCustomError(didReg, "IdentityNotEligible")
        .withArgs(alice.address);
    });

  });

  // ===========================================================================
  //  transferController()
  // ===========================================================================

  describe("transferController()", function () {

    beforeEach(async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
    });

    it("updates controller and emits DIDControllerChanged", async function () {
      await expect(didReg.connect(alice).transferController(alice.address, bob.address))
        .to.emit(didReg, "DIDControllerChanged")
        .withArgs(alice.address, alice.address, bob.address, (ts: bigint) => ts > 0n);

      const doc = await didReg.resolveDID(alice.address);
      expect(doc.controller).to.equal(bob.address);
    });

    it("new controller (bob) can now update the DID document", async function () {
      await didReg.connect(alice).transferController(alice.address, bob.address);
      await expect(
        didReg.connect(bob).updateDIDDocument(alice.address, DID_CID_ALICE2)
      ).to.emit(didReg, "DIDDocumentUpdated");
    });

    it("old controller (alice) can no longer update after transfer", async function () {
      await didReg.connect(alice).transferController(alice.address, bob.address);
      await expect(didReg.connect(alice).updateDIDDocument(alice.address, DID_CID_ALICE2))
        .to.be.revertedWithCustomError(didReg, "NotDIDController");
    });

    it("reverts ZeroAddress when newController is address(0)", async function () {
      await expect(
        didReg.connect(alice).transferController(
          alice.address,
          "0x0000000000000000000000000000000000000000"
        )
      ).to.be.revertedWithCustomError(didReg, "ZeroAddress");
    });

    it("reverts ControllerUnchanged when transferring to current controller", async function () {
      await expect(didReg.connect(alice).transferController(alice.address, alice.address))
        .to.be.revertedWithCustomError(didReg, "ControllerUnchanged")
        .withArgs(alice.address);
    });

    it("reverts NotDIDController when stranger calls transferController", async function () {
      await expect(didReg.connect(stranger).transferController(alice.address, stranger.address))
        .to.be.revertedWithCustomError(didReg, "NotDIDController");
    });

    it("reverts DIDIsDeactivated when DID is deactivated", async function () {
      await didReg.connect(alice).deactivateDID(alice.address);
      await expect(didReg.connect(alice).transferController(alice.address, bob.address))
        .to.be.revertedWithCustomError(didReg, "DIDIsDeactivated");
    });

  });

  // ===========================================================================
  //  deactivateDID()
  // ===========================================================================

  describe("deactivateDID()", function () {

    beforeEach(async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
    });

    it("controller can self-deactivate; emits DIDDeactivated", async function () {
      await expect(didReg.connect(alice).deactivateDID(alice.address))
        .to.emit(didReg, "DIDDeactivated")
        .withArgs(alice.address, alice.address, (ts: bigint) => ts > 0n);

      const doc = await didReg.resolveDID(alice.address);
      expect(doc.deactivated).to.be.true;
    });

    it("DID_ADMIN_ROLE can force-deactivate any DID", async function () {
      // admin already has DID_ADMIN_ROLE from constructor
      await expect(didReg.connect(admin).deactivateDID(alice.address))
        .to.emit(didReg, "DIDDeactivated")
        .withArgs(alice.address, admin.address, (ts: bigint) => ts > 0n);
    });

    it("reverts DIDIsDeactivated when called twice (deactivation is permanent)", async function () {
      await didReg.connect(alice).deactivateDID(alice.address);
      await expect(didReg.connect(alice).deactivateDID(alice.address))
        .to.be.revertedWithCustomError(didReg, "DIDIsDeactivated");
    });

    it("reverts NotDIDController when stranger calls deactivateDID", async function () {
      await expect(didReg.connect(stranger).deactivateDID(alice.address))
        .to.be.revertedWithCustomError(didReg, "NotDIDController");
    });

    it("reverts DIDNotFound for a wallet with no DID", async function () {
      await expect(didReg.connect(bob).deactivateDID(bob.address))
        .to.be.revertedWithCustomError(didReg, "DIDNotFound")
        .withArgs(bob.address);
    });

  });

  // ===========================================================================
  //  resolveDID()
  // ===========================================================================

  describe("resolveDID()", function () {

    it("returns the full document struct for an existing DID", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      const doc = await didReg.resolveDID(alice.address);

      expect(doc.controller).to.equal(alice.address);
      expect(doc.deactivated).to.be.false;
      expect(doc.createdAt).to.be.gt(0n);
      expect(doc.docHash).to.equal(ethers.keccak256(ethers.toUtf8Bytes(DID_CID_ALICE)));
    });

    it("is publicly readable (any caller)", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      const doc = await didReg.connect(stranger).resolveDID(alice.address);
      expect(doc.controller).to.equal(alice.address);
    });

    it("reverts DIDNotFound for a wallet with no DID", async function () {
      await expect(didReg.resolveDID(bob.address))
        .to.be.revertedWithCustomError(didReg, "DIDNotFound")
        .withArgs(bob.address);
    });

  });

  // ===========================================================================
  //  isDIDActive()
  // ===========================================================================

  describe("isDIDActive()", function () {

    it("returns false before DID is created", async function () {
      expect(await didReg.isDIDActive(alice.address)).to.be.false;
    });

    it("returns true after DID creation with Active identity", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      expect(await didReg.isDIDActive(alice.address)).to.be.true;
    });

    it("returns false after DID is deactivated", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      await didReg.connect(alice).deactivateDID(alice.address);
      expect(await didReg.isDIDActive(alice.address)).to.be.false;
    });

    it("returns false when identity is Suspended (even if DID is not deactivated)", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      await idReg.connect(admin).updateStatus(alice.address, 1); // Suspend
      expect(await didReg.isDIDActive(alice.address)).to.be.false;
    });

    it("returns false when identity is Revoked", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      await idReg.connect(admin).updateStatus(alice.address, 2); // Revoke
      expect(await didReg.isDIDActive(alice.address)).to.be.false;
    });

    it("returns true after identity is re-activated from Suspended", async function () {
      await didReg.connect(alice).createDID(DID_CID_ALICE);
      await idReg.connect(admin).updateStatus(alice.address, 1); // Suspend
      await idReg.connect(admin).updateStatus(alice.address, 0); // Re-activate
      expect(await didReg.isDIDActive(alice.address)).to.be.true;
    });

  });

});
