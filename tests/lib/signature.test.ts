// The webhook signature: only the exact body, signed with the shared secret,
// verifies.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sign, verify } from '../../lib/signature.ts';

const secret = 'test-secret';
const body = '{"id":"evt_1","type":"transaction.authorized"}';

// Feature: webhook
describe('signature', () => {
  it('verifies a body signed with the same secret, and refuses a changed body, another secret, and a missing or badly formed header', () => {
    const header = sign(body, secret);
    const digest = header.slice('sha256='.length);

    assert.match(header, /^sha256=[0-9a-f]{64}$/);
    assert.equal(verify(body, header, secret), true);

    assert.equal(verify(body.replace('evt_1', 'evt_2'), header, secret), false, 'a changed body');
    assert.equal(verify(body, sign(body, 'another-secret'), secret), false, 'signed with another secret');
    assert.equal(verify(body, undefined, secret), false, 'no header');
    assert.equal(verify(body, '', secret), false, 'an empty header');
    assert.equal(verify(body, digest, secret), false, 'the digest without "sha256="');
    assert.equal(verify(body, `sha512=${digest}`, secret), false, 'another algorithm name');
    assert.equal(verify(body, `${header}00`, secret), false, 'a digest that is too long');
  });
});
