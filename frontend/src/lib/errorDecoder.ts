/**
 * errorDecoder.ts
 *
 * Decodes raw Ethereum errors into human-readable strings.
 *
 * Coverage:
 *   • User wallet rejections (ACTION_REJECTED / 4001)
 *   • ABI string reverts  ("execution reverted: reason")
 *   • Solidity custom errors — all errors from:
 *       IdentityRegistry, DIDRegistry, CredentialManager,
 *       CredentialVerifier, SchemaRegistry, TrustedIssuerRegistry,
 *       NullifierRegistry (on-chain only, no ABI file)
 *   • OpenZeppelin AccessControl errors
 *   • Unknown / raw errors (shown safely without exposing internals)
 *
 * Selector computation:
 *   keccak256(signature).slice(0, 4) — all values verified by running
 *   the compute-selectors script against the live ABI files.
 */

// ---------------------------------------------------------------------------
//  SELECTOR → HUMAN MESSAGE MAP
// ---------------------------------------------------------------------------

/**
 * Maps the first 4 bytes of revert data (the custom-error selector) to a
 * concise, end-user-facing message.
 */
const SELECTOR_MAP: Record<string, string> = {
  // ── OpenZeppelin AccessControl ─────────────────────────────────────────────
  '0x6697b232': 'Access control: bad confirmation — contact the admin.',
  '0xe2517d3f': 'Your wallet does not have the required role for this action.',

  // ── IdentityRegistry ──────────────────────────────────────────────────────
  '0x45ed80e9': 'This wallet is already registered.',
  '0x094b3c1d': 'This identity is already revoked.',
  '0x1b46b254': 'This identity is already suspended.',
  '0x9f4e5f91': 'The CID you supplied is identical to the current one — no change made.',
  '0x6d911863': 'A document CID is required.',
  '0xf7f911f7': 'This identity is not active.',
  '0xe9dba273': 'Identity not found for this address.',
  '0xf0bfab1a': 'Invalid CID hash format.',
  '0xae794701': 'Invalid identity status transition.',
  '0xb1a1f8b8': 'Only the identity owner can perform this action.',
  '0x5c427cd9': 'Unauthorised — your wallet cannot call this function.',

  // ── DIDRegistry ───────────────────────────────────────────────────────────
  '0xa37f04ea': 'A DID already exists for this address.',
  '0x8e3c6db1': 'This DID has been deactivated.',
  '0x8ff3599d': 'DID not found for this address.',
  '0xfbadf337': 'The new controller is the same as the current one — no change made.',
  '0x984e6a81': 'The DID document hash is unchanged — no update needed.',
  '0x3756e1cd': 'A DID document CID is required.',
  '0x0094d1dc': 'Your identity is not eligible to create or update a DID.',
  '0x44b4f988': 'Only the DID controller can perform this action.',
  '0xe22e27eb': 'Internal: hex string length mismatch.',

  // ── CredentialManager ─────────────────────────────────────────────────────
  '0xaac64f45': 'This credential has already been revoked.',
  '0x0d99a0d1': 'Credential not found.',
  '0x050db834': 'A credential document CID is required.',
  '0x8dd8ff0e': 'The expiry date you supplied is in the past.',
  '0xf7c6f374': 'Issuer is not eligible — check the issuer wallet is active and holds ISSUER_ROLE.',
  '0x8ef20ef2': 'Query limit exceeded — reduce the page size.',
  '0xdbf103e5': 'Only the original issuer can revoke this credential.',
  '0x026c8841': 'Subject is not eligible — the subject wallet must have an active DID.',
  '0x3a4fcbb4': 'A schema hash is required.',

  // ── CredentialVerifier ────────────────────────────────────────────────────
  '0xbf52ac6c': 'Invalid public signals — the proof has the wrong number of public inputs.',

  // ── SchemaRegistry ────────────────────────────────────────────────────────
  '0xf7b1cf20': 'A schema name is required.',
  '0xb3118caa': 'This schema has already been registered.',
  '0x18f7a0d4': 'Schema not found.',

  // ── TrustedIssuerRegistry ─────────────────────────────────────────────────
  '0xb2658575': 'An issuer name is required.',
  '0xc9b12835': 'This issuer has already been registered.',
  '0x6ec3bc85': 'Issuer not found.',

  // ── NullifierRegistry (on-chain only, no ABI in frontend) ─────────────────
  '0xdc215c0a': 'This proof has already been used — replay attack prevented.',

  // ── Shared / multi-contract ────────────────────────────────────────────────
  '0xd92e233d': 'A zero address was supplied — check that all address fields are filled in.',
};

// ---------------------------------------------------------------------------
//  HELPERS
// ---------------------------------------------------------------------------

/** Returns true when the string looks like a 0x-prefixed hex payload (≥ 10 chars). */
function looksLikeHexData(data: string): boolean {
  return typeof data === 'string' && /^0x[0-9a-fA-F]{8,}/.test(data);
}

/**
 * Extract the first 4 bytes from raw revert data and look up in SELECTOR_MAP.
 * Returns null if the data is missing or the selector is not recognised.
 */
function decodeFromRawData(data: string): string | null {
  if (!looksLikeHexData(data)) return null;
  const selector = data.slice(0, 10).toLowerCase();
  return SELECTOR_MAP[selector] ?? null;
}

// ---------------------------------------------------------------------------
//  PUBLIC API
// ---------------------------------------------------------------------------

export interface DecodedError {
  /** Short, user-facing message. Always defined. */
  message: string;
  /**
   * Category:
   *   'rejection' — user dismissed the wallet prompt
   *   'revert'    — contract reverted (custom error or string reason)
   *   'network'   — RPC / connectivity failure
   *   'unknown'   — anything else
   */
  kind: 'rejection' | 'revert' | 'network' | 'unknown';
  /** The raw 4-byte selector hex, present only when a custom error was decoded. */
  selector?: string;
}

/**
 * Decode any error thrown by an ethers.js contract call into a structured,
 * human-readable result.
 *
 * @param err  The raw error object caught from a contract interaction.
 */
export function decodeContractError(err: unknown): DecodedError {
  if (!err || typeof err !== 'object') {
    return { message: 'An unexpected error occurred.', kind: 'unknown' };
  }

  const e = err as Record<string, any>;

  // ── 1. User rejected the wallet prompt ─────────────────────────────────
  // ethers v6 uses 'ACTION_REJECTED'; MetaMask legacy uses numeric 4001.
  if (
    e.code === 'ACTION_REJECTED' ||
    e.code === 4001 ||
    (typeof e.message === 'string' && /user (rejected|denied)/i.test(e.message))
  ) {
    return {
      message: 'Transaction cancelled — you rejected the request in your wallet.',
      kind: 'rejection',
    };
  }

  // ── 2. Network / RPC errors ─────────────────────────────────────────────
  if (e.code === 'NETWORK_ERROR' || e.code === 'TIMEOUT' || e.code === 'SERVER_ERROR') {
    return {
      message: 'Network error — check your connection and try again.',
      kind: 'network',
    };
  }

  // ── 3. Custom error via revert data ────────────────────────────────────
  // ethers v6 places raw revert data in e.data or e.error?.data.
  const rawData: string | undefined = e.data ?? e.error?.data;

  if (rawData && looksLikeHexData(rawData)) {
    const decoded = decodeFromRawData(rawData);
    const selector = rawData.slice(0, 10).toLowerCase();
    if (decoded) {
      return { message: decoded, kind: 'revert', selector };
    }
    // Known hex format but selector not in our map — expose selector for debugging.
    return {
      message: `Transaction reverted with an unrecognised error (${selector}).`,
      kind: 'revert',
      selector,
    };
  }

  // ── 4. String revert reason (legacy `require` with a message) ──────────
  // ethers v6: e.reason  |  e.shortMessage  |  e.revert?.args[0]
  const reason: string | undefined = e.reason ?? e.shortMessage ?? e.revert?.args?.[0];
  if (reason && typeof reason === 'string') {
    const clean = reason
      .replace(/^execution reverted:\s*/i, '')
      .replace(/^reverted with reason string\s*/i, '')
      .trim();
    if (clean.length > 0) {
      return { message: clean, kind: 'revert' };
    }
  }

  // ── 5. Scan nested error chain ─────────────────────────────────────────
  // Some wallet / RPC middleware wraps the real error one level deep.
  const nested = e.error ?? e.cause;
  if (nested && nested !== err) {
    const nestedResult = decodeContractError(nested);
    if (nestedResult.kind !== 'unknown') return nestedResult;
  }

  // ── 6. Sanitised raw message fallback ──────────────────────────────────
  if (typeof e.message === 'string' && e.message.length > 0) {
    // Take only the first line to avoid leaking stack traces.
    const firstLine = e.message.split('\n')[0].trim();
    if (firstLine.length > 0 && firstLine.length < 300) {
      return { message: firstLine, kind: 'unknown' };
    }
  }

  return { message: 'An unexpected error occurred.', kind: 'unknown' };
}
