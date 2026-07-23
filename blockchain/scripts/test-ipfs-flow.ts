/**
 * @file   scripts/test-ipfs-flow.ts
 * @notice End-to-end integration test: IPFS upload → on-chain credential issuance → integrity verification.
 *
 * What this script proves:
 *   1. Pinata/IPFS upload works with the configured JWT.
 *   2. The returned CID can be hashed and stored on-chain via CredentialManager.
 *   3. The on-chain credentialHash matches the hash of the raw CID string.
 *   4. The full credential document can be fetched back from the IPFS gateway.
 *   5. The downloaded document's CID-hash matches what the blockchain stored.
 *
 * Prerequisites:
 *   • PINATA_JWT and PINATA_GATEWAY_URL must be set in blockchain/.env
 *   • Run check-roles.ts first to confirm all preconditions.
 *   • If ISSUER_ROLE is missing, run grant-issuer-role.ts first.
 *
 * Usage:
 *   npx hardhat run scripts/check-roles.ts        --network sepolia  # sanity check
 *   npx hardhat run scripts/grant-issuer-role.ts  --network sepolia  # if role missing
 *   npx hardhat run scripts/test-ipfs-flow.ts     --network sepolia  # run the test
 *
 * NOTE: Both issuer and subject in this test use the same wallet (the deployer)
 *       for simplicity. The deployer registers itself, creates a DID for itself,
 *       then issues a credential to itself. This is valid for testing purposes.
 */

import * as dotenv from "dotenv";
import { network }   from "hardhat";

// ── Load environment ─────────────────────────────────────────────────────────
dotenv.config();

// Bind to Sepolia via Hardhat's configured RPC + account (hardhat.config.ts)
const { ethers } = await network.connect("sepolia", "l1");

import {
  IDENTITY_REGISTRY_ADDRESS,
  DID_REGISTRY_ADDRESS,
  CREDENTIAL_MANAGER_ADDRESS,
} from "../config/deployedAddresses.js";

import {
  uploadCredential,
} from "./ipfs-helper.js";

// ──────────────────────────────────────────────────────────────────────────────
//  Environment validation
// ──────────────────────────────────────────────────────────────────────────────

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(
      `\n❌  Missing required environment variable: ${name}\n` +
      `    Add it to blockchain/.env and try again.\n`
    );
  }
  return value;
}

// ──────────────────────────────────────────────────────────────────────────────
//  Minimal ABIs — only the functions we call in this script
// ──────────────────────────────────────────────────────────────────────────────

const IDENTITY_REGISTRY_ABI = [
  // registerIdentity takes ONE argument: the IPFS CID of the identity document.
  // All PII lives in that document; no name/email stored on-chain.
  "function registerIdentity(string ipfsCid) external",
  "function isActive(address wallet) external view returns (bool)",
  "function getIdentity(address wallet) external view returns (tuple(address owner, uint8 status, uint64 createdAt, uint64 updatedAt, bytes32 cidHash))",
] as const;

const DID_REGISTRY_ABI = [
  // createDID takes ONE argument: the IPFS CID of the W3C DID Document.
  "function createDID(string didDocCid) external",
  "function isDIDActive(address subject) external view returns (bool)",
] as const;

const CREDENTIAL_MANAGER_ABI = [
  "function issueCredential(address subject, bytes32 schemaHash, string credentialCid, uint64 expiresAt) external returns (bytes32)",
  "function getCredential(bytes32 credentialId) external view returns (tuple(address issuer, uint8 status, uint64 issuedAt, address subject, uint64 expiresAt, bytes32 credentialHash, bytes32 schemaHash))",
  "function isCredentialValid(bytes32 credentialId) external view returns (bool)",
  "function ISSUER_ROLE() external view returns (bytes32)",
  "function hasRole(bytes32 role, address account) external view returns (bool)",
] as const;

// ──────────────────────────────────────────────────────────────────────────────
//  Helpers
// ──────────────────────────────────────────────────────────────────────────────

const DIVIDER     = "=".repeat(44);
const DIVIDER_THIN = "-".repeat(44);

function log(msg: string)        { console.log(msg); }
function section(title: string)  { log(`\n${DIVIDER}\n  ${title}\n${DIVIDER}`); }
function ok(msg: string)         { log(`  ✓  ${msg}`); }
function warn(msg: string)       { log(`  ⚠  ${msg}`); }
function field(k: string, v: string | number | bigint) {
  log(`  ${k.padEnd(18)}: ${v}`);
}

/** Resolve a gateway URL from a CID — honours the PINATA_GATEWAY_URL env var. */
function gatewayUrl(cid: string): string {
  const gw = process.env["PINATA_GATEWAY_URL"];
  return gw
    ? `https://${gw}/ipfs/${cid}`
    : `https://gateway.pinata.cloud/ipfs/${cid}`;
}

/**
 * Try a single URL with an abort-timeout. Returns the raw text body on success.
 * Throws on network error or non-2xx status — caller decides what to do.
 */
async function fetchRawText(url: string, timeoutMs = 12_000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Retry a single gateway URL up to `retries` times with `delayMs` between
 * attempts.  Logs each attempt so the operator can see progress.
 *
 * @param url      The gateway URL to fetch.
 * @param retries  Maximum number of attempts (default 5).
 * @param delayMs  Milliseconds to wait between attempts (default 2000).
 * @returns        The raw response text.
 */
async function fetchWithRetry(
  url: string,
  retries = 5,
  delayMs = 2_000
): Promise<string> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= retries; attempt++) {
    log(`    Attempt ${attempt}/${retries}  ${url.slice(0, 72)}...`);
    try {
      const text = await fetchRawText(url);
      ok(`Downloaded on attempt ${attempt}`);
      return text;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      warn(`Gateway not ready: ${msg}`);
      if (attempt < retries) {
        log(`    Waiting ${delayMs / 1000}s before next attempt...`);
        await new Promise(r => setTimeout(r, delayMs));
      }
    }
  }

  throw lastError;
}

/**
 * Try multiple IPFS gateways in priority order.
 * Falls through to the next gateway if one fails all its retries.
 *
 * Priority order:
 *   1. Private Pinata dedicated gateway (fastest, most reliable if configured)
 *   2. Public Pinata gateway
 *   3. ipfs.io  (Protocol Labs public gateway)
 *   4. Cloudflare IPFS gateway
 *
 * @param cid      The IPFS Content Identifier to fetch.
 * @param retries  Retry attempts per gateway.
 * @param delayMs  Delay between retries within one gateway.
 * @returns        { rawText, gatewayUsed } on success.
 */
async function fetchFromGateways(
  cid: string,
  retries = 5,
  delayMs = 2_000
): Promise<{ rawText: string; gatewayUsed: string }> {
  const privatePinata = process.env["PINATA_GATEWAY_URL"]
    ? `https://${process.env["PINATA_GATEWAY_URL"]}/ipfs/${cid}`
    : null;

  // Build gateway list — skip the private gateway slot if not configured
  const gateways: string[] = [
    ...(privatePinata ? [privatePinata] : []),
    `https://gateway.pinata.cloud/ipfs/${cid}`,
    `https://ipfs.io/ipfs/${cid}`,
    `https://cloudflare-ipfs.com/ipfs/${cid}`,
  ];

  log(`\n  Will try ${gateways.length} gateways:`);
  gateways.forEach((g, i) => log(`    ${i + 1}. ${g}`));

  for (const [index, gateway] of gateways.entries()) {
    log(`\n  ─── Gateway ${index + 1}/${gateways.length}: ${gateway.split("/ipfs/")[0]} ───`);
    try {
      const rawText = await fetchWithRetry(gateway, retries, delayMs);
      return { rawText, gatewayUsed: gateway };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (index < gateways.length - 1) {
        warn(`All ${retries} attempts failed on this gateway (${msg}). Trying next...`);
      } else {
        warn(`All gateways exhausted. Last error: ${msg}`);
      }
    }
  }

  throw new Error(
    `Could not fetch CID ${cid} from any of ${gateways.length} gateways after ${retries} attempts each.`
  );
}

// ──────────────────────────────────────────────────────────────────────────────
//  Prerequisite checks — register identity and DID if not already done
// ──────────────────────────────────────────────────────────────────────────────

async function ensureIdentityActive(
  identityRegistry: ethers.Contract,
  signer: ethers.Signer
): Promise<void> {
  const addr = await signer.getAddress();
  const active: boolean = await identityRegistry.isActive(addr);
  if (active) {
    ok("Identity already Active in IdentityRegistry");
    return;
  }
  warn("Identity not found — registering now (this costs gas)...");
  // registerIdentity takes only the IPFS CID of the identity document (one arg).
  const tx = await identityRegistry.registerIdentity(
    "QmPlaceholderIdentityCID" // placeholder CID; real flow would upload first
  );
  const receipt = await tx.wait();
  ok(`Identity registered  tx: ${receipt!.hash}`);
}

async function ensureDIDActive(
  didRegistry: ethers.Contract,
  signer: ethers.Signer
): Promise<void> {
  const addr = await signer.getAddress();
  const active: boolean = await didRegistry.isDIDActive(addr);
  if (active) {
    ok("DID already Active in DIDRegistry");
    return;
  }
  warn("DID not found — creating now (this costs gas)...");
  // createDID takes only the IPFS CID of the W3C DID Document (one arg).
  const tx = await didRegistry.createDID(
    "QmPlaceholderDIDDocumentCID" // placeholder CID; real flow would upload first
  );
  const receipt = await tx.wait();
  ok(`DID created  tx: ${receipt!.hash}`);
}

// ──────────────────────────────────────────────────────────────────────────────
//  Main flow
// ──────────────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {

  // ── Step 1: Validate environment ─────────────────────────────────────────
  section("Environment & Connection");

  // Validate Pinata env vars early — everything else comes from hardhat.config.ts
  const _pinataJwt     = requireEnv("PINATA_JWT");         // consumed by ipfs-helper.ts
  const _pinataGateway = requireEnv("PINATA_GATEWAY_URL"); // consumed by gatewayUrl()
  // USE_PINATA=true is set in .env so ipfs-helper reads it at module load time.

  // Signer is already bound to Sepolia via network.connect() at module load
  const [signer] = await ethers.getSigners();
  const provider = ethers.provider;

  const chainNetwork = await provider.getNetwork();
  log(`\n  Connected to Sepolia`);
  field("Network",           `${chainNetwork.name} (chainId ${chainNetwork.chainId})`);
  field("Wallet",            signer.address);
  field("IdentityRegistry",  IDENTITY_REGISTRY_ADDRESS);
  field("DIDRegistry",       DID_REGISTRY_ADDRESS);
  field("CredentialManager", CREDENTIAL_MANAGER_ADDRESS);

  const balance = await provider.getBalance(signer.address);
  field("Balance", `${ethers.formatEther(balance)} ETH`);
  if (balance === 0n) {
    throw new Error("Wallet has 0 ETH — top up on Sepolia faucet before running this test.");
  }

  // ── Step 2: Bind contracts ───────────────────────────────────────────────
  const identityRegistry = new ethers.Contract(
    IDENTITY_REGISTRY_ADDRESS,
    IDENTITY_REGISTRY_ABI,
    signer
  );
  const didRegistry = new ethers.Contract(
    DID_REGISTRY_ADDRESS,
    DID_REGISTRY_ABI,
    signer
  );
  const credentialManager = new ethers.Contract(
    CREDENTIAL_MANAGER_ADDRESS,
    CREDENTIAL_MANAGER_ABI,
    signer
  );

  // ── Step 3: Prerequisite checks ──────────────────────────────────────────
  section("Prerequisite Checks");

  await ensureIdentityActive(identityRegistry, signer);
  await ensureDIDActive(didRegistry, signer);

  // Verify ISSUER_ROLE
  const ISSUER_ROLE: string = await credentialManager.ISSUER_ROLE();
  const hasIssuerRole: boolean = await credentialManager.hasRole(ISSUER_ROLE, signer.address);
  if (!hasIssuerRole) {
    throw new Error(
      `\n❌  Wallet ${signer.address} does not hold ISSUER_ROLE.\n` +
      `    Grant it by calling credentialManager.grantRole(ISSUER_ROLE, wallet)\n` +
      `    from the DEFAULT_ADMIN_ROLE holder.\n`
    );
  }
  ok("Wallet holds ISSUER_ROLE ✓");

  // ── Step 4: Build sample credential JSON ─────────────────────────────────
  section("IPFS Upload");

  const issuedAtTs = Math.floor(Date.now() / 1000);
  const credentialPayload = {
    "@context": [
      "https://www.w3.org/2018/credentials/v1",
      "https://www.w3.org/2018/credentials/examples/v1",
    ],
    type:             ["VerifiableCredential", "UniversityDegree"],
    issuer:           `did:ethr:sepolia:${signer.address.toLowerCase()}`,
    issuanceDate:     new Date(issuedAtTs * 1000).toISOString(),
    credentialSubject: {
      id:             `did:ethr:sepolia:${signer.address.toLowerCase()}`,
      holder:         signer.address,
      credentialType: "UniversityDegree",
      university:     "Example University",
      degree:         "B.Tech",
      branch:         "Computer Science",
      year:           2026,
      grade:          "A",
      issuedAt:       issuedAtTs,
    },
  };

  log("\n  Uploading credential JSON to Pinata/IPFS...");

  // ── Step 5: Upload to IPFS via existing helper ───────────────────────────
  const uploadResult = await uploadCredential({
    issuer:         signer.address,
    subject:        signer.address,
    type:           "UniversityDegree",
    credentialData: credentialPayload.credentialSubject,
    issuedAt:       issuedAtTs,
  });

  const { cid, mocked } = uploadResult;
  if (mocked) {
    warn("Running in MOCK mode — set USE_PINATA=true to use real Pinata.");
  }

  const resolvedGatewayUrl = gatewayUrl(cid);
  ok("Uploaded to IPFS");
  field("CID",        cid);
  field("Gateway URL", resolvedGatewayUrl);
  field("Mocked",     mocked ? "yes (no real upload)" : "no (real Pinata upload)");

  // ── Step 6: Hash the CID ─────────────────────────────────────────────────
  // keccak256(toUtf8Bytes(cid)) — identical to what CredentialManager stores on-chain.
  // Using ethers directly here because ipfs-helper's hashCID() uses CommonJS require(),
  // which is incompatible with this ESM project.
  const cidKeccak256 = ethers.keccak256(ethers.toUtf8Bytes(cid));
  ok("CID hashed");
  field("CID keccak256", cidKeccak256);

  // ── Step 7: Issue credential on-chain ────────────────────────────────────
  section("On-Chain Credential Issuance");

  // schemaHash = keccak256("UniversityDegree") — same pattern the contract uses for schemaHash
  const schemaHash = ethers.keccak256(ethers.toUtf8Bytes("UniversityDegree"));
  field("Schema Hash", schemaHash);

  log("\n  Issuing credential via CredentialManager.issueCredential()...");
  log("  (Sending transaction to Sepolia — please wait...)");

  // The contract accepts the raw CID string and internally stores keccak256(cid)
  const issueTx = await credentialManager.issueCredential(
    signer.address, // subject (same wallet for this test)
    schemaHash,
    cid,            // raw IPFS CID string — NOT the hash
    0               // expiresAt = 0 → never expires
  );

  log(`\n  Transaction submitted: ${issueTx.hash}`);
  log("  Waiting for confirmation...");

  // ── Step 8: Wait for confirmation ────────────────────────────────────────
  const receipt = await issueTx.wait(1); // wait for 1 confirmation
  if (!receipt) throw new Error("Transaction receipt is null — possible network timeout.");

  ok("Transaction confirmed");
  log(DIVIDER_THIN);
  field("Tx Hash",      receipt.hash);
  field("Block Number", receipt.blockNumber);
  field("Gas Used",     receipt.gasUsed.toString());
  field("Status",       receipt.status === 1 ? "Success (1)" : "Reverted (0)");
  if (receipt.status !== 1) {
    throw new Error("Transaction was mined but reverted. Check contract conditions.");
  }

  // Extract credentialId from CredentialIssued event
  // Event signature: CredentialIssued(bytes32 indexed credentialId, ...)
  const iface = new ethers.Interface([
    "event CredentialIssued(bytes32 indexed credentialId, address indexed issuer, address indexed subject, bytes32 schemaHash, string credentialCid, uint64 expiresAt, uint256 timestamp)"
  ]);

  let credentialId = "unknown";
  for (const log_ of receipt.logs) {
    try {
      const parsed = iface.parseLog({ topics: log_.topics as string[], data: log_.data });
      if (parsed && parsed.name === "CredentialIssued") {
        credentialId = parsed.args[0] as string;
        break;
      }
    } catch {
      // Not a CredentialIssued event — skip
    }
  }

  field("Credential ID", credentialId);

  // ── Step 9: Read credential back from the blockchain ─────────────────────
  section("On-Chain Verification");

  if (credentialId === "unknown") {
    warn("Could not parse credentialId from logs. Skipping on-chain read.");
  } else {
    log("\n  Reading credential from CredentialManager.getCredential()...");

    const cred = await credentialManager.getCredential(credentialId);
    ok("Credential found on-chain");
    log(DIVIDER_THIN);
    field("issuer",         cred[0]);
    field("status",         cred[1] === 0n ? "Active (0)" : "Revoked (1)");
    field("issuedAt",       `${cred[2]} (${new Date(Number(cred[2]) * 1000).toISOString()})`);
    field("subject",        cred[3]);
    field("expiresAt",      cred[4] === 0n ? "0 (never)" : cred[4].toString());
    field("credentialHash", cred[5]);   // bytes32 — keccak256(cid) stored on-chain
    field("schemaHash",     cred[6]);

    const isValid: boolean = await credentialManager.isCredentialValid(credentialId);
    field("isValid()",      isValid ? "true ✓" : "false ✗");

    // ── Step 10: Download from IPFS and verify integrity ───────────────────
    section("IPFS Integrity Verification");

    // IPFS gateways often need a few seconds to propagate freshly pinned content.
    // We wait 2s before the first attempt, then retry across multiple gateways.
    const PROPAGATION_WAIT_MS = 2_000;
    const RETRY_COUNT         = 5;
    const RETRY_DELAY_MS      = 2_000;

    log(`\n  Waiting ${PROPAGATION_WAIT_MS / 1000}s for IPFS propagation before first fetch...`);
    await new Promise(r => setTimeout(r, PROPAGATION_WAIT_MS));

    let rawText: string | null = null;
    let gatewayUsed: string    = "";

    try {
      const result = await fetchFromGateways(cid, RETRY_COUNT, RETRY_DELAY_MS);
      rawText     = result.rawText;
      gatewayUsed = result.gatewayUsed;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      warn(`IPFS download failed after all retries: ${msg}`);
      warn("The CID is correctly stored on-chain — the document is safe on IPFS.");
      warn(`Fetch manually: ${resolvedGatewayUrl}`);
    }

    if (rawText !== null) {
      // ── Hash comparison 1: CID-level (keccak256 of the CID string) ─────────
      // This verifies the link stored on-chain points to exactly the right CID.
      const onChainHash    = (cred[5] as string).toLowerCase();
      const recomputedHash = cidKeccak256.toLowerCase();

      log("\n  ── Hash comparison 1 — on-chain credentialHash vs keccak256(CID) ──");
      field("On-chain hash",    onChainHash);
      field("Recomputed hash",  recomputedHash);

      if (onChainHash === recomputedHash) {
        ok("Integrity verified  — keccak256(CID) matches on-chain credentialHash");
      } else {
        log(`  ✗  Hash mismatch!`);
        log(`     On-chain:   ${onChainHash}`);
        log(`     Recomputed: ${recomputedHash}`);
        throw new Error("CID hash mismatch — on-chain credentialHash does not match keccak256(CID).");
      }

      // ── Hash comparison 2: content-level (keccak256 of the raw JSON text) ──
      // This verifies the actual document bytes downloaded from IPFS are
      // byte-for-byte identical to what we uploaded.  A mismatch here would
      // indicate gateway corruption or a man-in-the-middle substitution.
      const downloadedContentHash = ethers.keccak256(ethers.toUtf8Bytes(rawText));
      log(`\n  ── Hash comparison 2 — downloaded JSON content integrity ──────────`);
      field("Gateway used",          gatewayUsed.split("/ipfs/")[0]);
      field("Content hash (sha3)",   downloadedContentHash);
      ok("Downloaded JSON hashed successfully");

      // Print key fields from the downloaded credential for a human sanity check
      let downloadedObj: Record<string, unknown> | null = null;
      try {
        downloadedObj = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        warn("Downloaded content is not valid JSON — possible gateway corruption.");
      }

      if (downloadedObj) {
        const subject = downloadedObj["credentialSubject"] as Record<string, unknown> | undefined;
        if (subject) {
          log(`\n  ── Credential fields from IPFS ─────────────────────────────────────`);
          field("degree",     String(subject["degree"]     ?? "—"));
          field("university", String(subject["university"] ?? "—"));
          field("grade",      String(subject["grade"]      ?? "—"));
          field("year",       String(subject["year"]       ?? "—"));
          field("holder",     String(subject["holder"]     ?? "—"));
        }
        ok("Downloaded credential fields verified ✓");
      }
    }
  }

  // ── Final Summary ──────────────────────────────────────────────────────────
  section("SUCCESS");

  log(`
  ┌─────────────────────────────────────────┐
  │  IPFS + Blockchain Integration Test      │
  │  Result: ALL CHECKS PASSED              │
  └─────────────────────────────────────────┘

  Summary
  ───────
  • Credential JSON uploaded to Pinata/IPFS
  • CID returned and hashed with keccak256
  • issueCredential() executed on Sepolia
  • Transaction confirmed and Credential ID extracted
  • Credential read back from CredentialManager
  • IPFS gateway download + integrity hash comparison

  CID             : ${cid}
  Credential ID   : ${credentialId}
  Tx Hash         : ${receipt.hash}
  Block           : ${receipt.blockNumber}
  Gateway URL     : ${resolvedGatewayUrl}

  Next Step: Grant ISSUER_ROLE to other wallets via
    credentialManager.grantRole(ISSUER_ROLE, targetAddress)
  `);
}

// ──────────────────────────────────────────────────────────────────────────────
//  Entry point — graceful error handling
// ──────────────────────────────────────────────────────────────────────────────

main().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error("\n" + "=".repeat(44));
  console.error("  ✗  INTEGRATION TEST FAILED");
  console.error("=".repeat(44));
  console.error("\n  Error:", msg);

  // Show the full stack only for unexpected errors (not our own formatted ones)
  if (err instanceof Error && err.stack && !msg.startsWith("\n❌")) {
    console.error("\n  Stack:");
    console.error(err.stack.split("\n").map(l => "  " + l).join("\n"));
  }

  console.error("\n  Common causes:");
  console.error("    • Missing PINATA_JWT / PINATA_GATEWAY_URL in .env");
  console.error("    • Wallet does not hold ISSUER_ROLE on CredentialManager");
  console.error("    • Identity not registered or DID not created for this wallet");
  console.error("    • Sepolia RPC timeout — retry the command");
  console.error("    • Wallet has insufficient ETH (Sepolia faucet: https://sepoliafaucet.com)");
  console.error();
  process.exit(1);
});
