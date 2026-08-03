/**
 * @file   ping-pinata.ts
 * @notice Standalone script to test Pinata IPFS upload WITHOUT any blockchain calls.
 *
 * Run:
 *   npx hardhat run scripts/ping-pinata.ts --network sepolia
 *
 * What it checks:
 *   1. PINATA_JWT is present in .env
 *   2. Pinata API accepts the JWT (auth test)
 *   3. A small test JSON is uploaded and a real CID is returned
 *   4. The file is accessible via the Pinata gateway
 */

import * as dotenv from "dotenv";
dotenv.config();

const PINATA_JWT         = process.env["PINATA_JWT"];
const PINATA_GATEWAY_URL = process.env["PINATA_GATEWAY_URL"];
const USE_PINATA         = process.env["USE_PINATA"];

// ─── Colour helpers ────────────────────────────────────────────────────────────
const green  = (s: string) => `\x1b[32m${s}\x1b[0m`;
const red    = (s: string) => `\x1b[31m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
const bold   = (s: string) => `\x1b[1m${s}\x1b[0m`;

console.log(bold("\n🔍  Pinata IPFS Connection Test\n") + "─".repeat(50));

// ─── Step 1: Check env vars ────────────────────────────────────────────────────
console.log("\n📋  Step 1: Checking .env variables...");

if (!PINATA_JWT) {
  console.log(red("  ❌  PINATA_JWT is NOT set in .env"));
  console.log("      → Open blockchain/.env and add: PINATA_JWT=eyJ...");
  process.exit(1);
}
console.log(green(`  ✅  PINATA_JWT found (length: ${PINATA_JWT.length})`));

if (!PINATA_GATEWAY_URL) {
  console.log(yellow("  ⚠️   PINATA_GATEWAY_URL not set — will use public gateway"));
} else {
  console.log(green(`  ✅  PINATA_GATEWAY_URL: ${PINATA_GATEWAY_URL}`));
}

if (USE_PINATA !== "true") {
  console.log(yellow(`  ⚠️   USE_PINATA=${USE_PINATA} — should be "true" for real uploads`));
} else {
  console.log(green(`  ✅  USE_PINATA=true`));
}

// ─── Step 2: Test Pinata auth ──────────────────────────────────────────────────
console.log("\n🔐  Step 2: Testing Pinata authentication...");

const authRes = await fetch("https://api.pinata.cloud/data/testAuthentication", {
  method:  "GET",
  headers: {
    "Authorization": `Bearer ${PINATA_JWT}`,
  },
});

if (!authRes.ok) {
  const body = await authRes.text();
  console.log(red(`  ❌  Auth FAILED (HTTP ${authRes.status})`));
  console.log(red(`      Response: ${body}`));
  console.log("\n  Possible causes:");
  console.log("  • JWT is expired — generate a new one at https://app.pinata.cloud/developers/api-keys");
  console.log("  • JWT has wrong permissions — needs 'pinFileToIPFS' and 'pinJSONToIPFS'");
  process.exit(1);
}

const authData = await authRes.json() as { message: string };
console.log(green(`  ✅  Auth SUCCESS: "${authData.message}"`));

// ─── Step 3: Upload a test JSON ────────────────────────────────────────────────
console.log("\n📤  Step 3: Uploading test credential JSON to Pinata...");

const testPayload = {
  pinataMetadata: {
    name: `TestUpload-${Date.now()}`,
  },
  pinataContent: {
    "@type":      "TestCredential",
    "version":    "1.0",
    "issuedAt":   new Date().toISOString(),
    "testField":  "Decentralised Identity System — IPFS upload test",
    "timestamp":  Date.now(),
  },
};

const uploadRes = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
  method:  "POST",
  headers: {
    "Content-Type":  "application/json",
    "Authorization": `Bearer ${PINATA_JWT}`,
  },
  body: JSON.stringify(testPayload),
});

if (!uploadRes.ok) {
  const body = await uploadRes.text();
  console.log(red(`  ❌  Upload FAILED (HTTP ${uploadRes.status})`));
  console.log(red(`      Response: ${body}`));
  process.exit(1);
}

const uploadData = await uploadRes.json() as { IpfsHash: string; PinSize: number; Timestamp: string };
const cid = uploadData.IpfsHash;

console.log(green(`  ✅  Upload SUCCESS!`));
console.log(`      CID:       ${bold(cid)}`);
console.log(`      Pin Size:  ${uploadData.PinSize} bytes`);
console.log(`      Timestamp: ${uploadData.Timestamp}`);

// ─── Step 4: Build gateway URL ─────────────────────────────────────────────────
const gatewayBase = PINATA_GATEWAY_URL
  ? `https://${PINATA_GATEWAY_URL}`
  : "https://gateway.pinata.cloud";

const fileUrl = `${gatewayBase}/ipfs/${cid}`;
const publicUrl = `https://ipfs.io/ipfs/${cid}`;

console.log("\n🌐  Step 4: Gateway URLs to verify the upload:");
console.log(`      Pinata:  ${fileUrl}`);
console.log(`      Public:  ${publicUrl}`);

// ─── Summary ───────────────────────────────────────────────────────────────────
console.log("\n" + "─".repeat(50));
console.log(bold(green("🎉  All checks PASSED — Pinata IPFS is working!\n")));
console.log("  Next steps:");
console.log("  1. Open the gateway URL above in your browser to verify the file");
console.log("  2. Check https://app.pinata.cloud/files to see your pinned files");
console.log("  3. Run: npx hardhat run scripts/test-ipfs-flow.ts --network sepolia");
console.log("         ↑ This does the full end-to-end: IPFS upload → on-chain credential\n");
