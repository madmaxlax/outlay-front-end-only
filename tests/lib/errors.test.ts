// toErrorResponse decides what a caller sees when something goes wrong.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { invalid, toErrorResponse } from '../../lib/errors.ts';

// Feature: set-up
describe('toErrorResponse', () => {
  it('keeps the status, code and message of an AppError, and turns any other error into a 500 that says nothing about the cause', () => {
    const refusal = toErrorResponse(invalid('missing_details', 'Add a category and a memo first.'));
    assert.deepEqual(refusal, {
      status: 422,
      body: { error: { code: 'missing_details', message: 'Add a category and a memo first.' } },
    });

    const unexpected = toErrorResponse(new Error('SQLITE_CONSTRAINT: users.email'));
    assert.equal(unexpected.status, 500);
    assert.equal(unexpected.body.error.code, 'internal_error');
    assert.ok(!unexpected.body.error.message.includes('SQLITE'), 'the cause stays out of the message');
  });
});
