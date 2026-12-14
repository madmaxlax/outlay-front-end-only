// Signs and checks card-event bodies. The card feed and Outlay share a
// secret. The feed sends HMAC-SHA256(secret, raw body) in the
// X-Outlay-Signature header; Outlay works out the same value and compares,
// which proves the body came from the feed and was not changed on the way.
// @noble/hashes does the hashing, because the browser has no synchronous HMAC.

import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

const PREFIX = 'sha256=';

/** The header value for a body: "sha256=" followed by 64 hex characters. */
export function sign(rawBody: string, secret: string): string {
  return PREFIX + bytesToHex(hmac(sha256, utf8ToBytes(secret), utf8ToBytes(rawBody)));
}

/**
 * True only when `header` is the signature of exactly this body. A missing
 * header, a wrong prefix, a wrong length and a wrong digest are all false.
 */
export function verify(rawBody: string, header: string | undefined, secret: string): boolean {
  if (typeof header !== 'string') return false;
  const expected = sign(rawBody, secret);
  if (header.length !== expected.length) return false;
  // Compares every character even after a mismatch, so the time taken gives
  // no hint about how much of a forged signature was right.
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ header.charCodeAt(i);
  return difference === 0;
}
