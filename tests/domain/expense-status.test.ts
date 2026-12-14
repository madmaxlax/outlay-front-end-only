// The allowed moves between expense statuses, checked against the contract.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EXPENSE_STATUSES, canMove, isEditable } from '../../lib/domain/expense-status.ts';

// Feature: set-up
describe('expense status', () => {
  it('allows the four moves in the contract and no others, so approved is final and details change only before a decision or after a rejection', () => {
    assert.equal(canMove('needs_details', 'submitted'), true);
    assert.equal(canMove('submitted', 'approved'), true);
    assert.equal(canMove('submitted', 'rejected'), true);
    assert.equal(canMove('rejected', 'submitted'), true);

    assert.equal(canMove('needs_details', 'approved'), false);
    assert.equal(canMove('needs_details', 'rejected'), false);
    assert.equal(canMove('submitted', 'needs_details'), false);
    assert.equal(canMove('rejected', 'approved'), false);
    for (const status of EXPENSE_STATUSES) {
      assert.equal(canMove('approved', status), false, `approved to ${status}`);
    }

    assert.equal(isEditable('needs_details'), true);
    assert.equal(isEditable('rejected'), true);
    assert.equal(isEditable('submitted'), false, 'a submitted expense cannot be edited');
    assert.equal(isEditable('approved'), false, 'an approved expense cannot be edited');
  });
});
