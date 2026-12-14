// The expense service: what an employee may do to an expense, and when.
// Listing and reading by id with no status are tested over HTTP in
// tests/routes/api.test.ts and at the repository.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createExpenseService } from '../../lib/services/expense-service.ts';
import { createTestCompany, fixedClock } from '../helpers.ts';

const NOW = '2027-03-03T12:00:00.000Z';
const INES = 'usr_ines_marlow';
const TOBIAS = 'usr_tobias_reed';
const CORA = 'usr_cora_lind';
const DETAILS = { category: 'meals' as const, memo: 'Coffee with a client' };

function setUp() {
  const { transactions, expenses, spend } = createTestCompany();
  const service = createExpenseService({ expenses, clock: fixedClock(NOW) });
  return { service, transactions, spend };
}

// Feature: employee details and submit
describe('expense service: details and submit', () => {
  it('saves details on an expense that needs details, changing only the fields sent and storing a blank memo as nothing', () => {
    const { service, spend } = setUp();
    spend('coffee', TOBIAS, 'needs_details');

    const saved = service.updateDetails('exp_coffee', {
      category: 'meals', memo: '  Coffee with a client  ', receiptNote: 'Paper receipt on file',
    });
    assert.partialDeepStrictEqual(saved, {
      category: 'meals', memo: 'Coffee with a client', receiptNote: 'Paper receipt on file', status: 'needs_details',
    });

    const changed = service.updateDetails('exp_coffee', { memo: 'Coffee with the Lakeside buyer' });
    assert.partialDeepStrictEqual(changed, {
      category: 'meals', memo: 'Coffee with the Lakeside buyer', receiptNote: 'Paper receipt on file',
    });
    assert.deepEqual(service.get('exp_coffee'), changed);

    assert.equal(service.updateDetails('exp_coffee', { memo: 'x'.repeat(500) }).memo?.length, 500, 'a memo of exactly 500 characters is allowed');
    assert.equal(service.updateDetails('exp_coffee', { memo: '   ' }).memo, null, 'a blank memo is stored as null');
  });

  it('refuses details it cannot store, and any edit to an expense that is submitted, approved or missing', () => {
    const { service, spend } = setUp();
    spend('coffee', TOBIAS, 'needs_details', { memo: 'Coffee with a client' });
    spend('sent', TOBIAS, 'submitted', { category: 'meals', memo: 'Team lunch' });
    spend('done', CORA, 'approved', { category: 'travel', memo: 'Taxi to the depot' });

    assert.throws(() => service.updateDetails('exp_coffee', { category: 'snacks' }), { status: 422, code: 'invalid_category' }, 'a category that is not on the list');
    assert.throws(() => service.updateDetails('exp_coffee', { memo: 'x'.repeat(501) }), { status: 422, code: 'invalid_field' }, 'a memo over 500 characters');
    assert.throws(() => service.updateDetails('exp_coffee', { receiptNote: 42 }), { status: 422, code: 'invalid_field' }, 'a receipt note that is not text');
    assert.partialDeepStrictEqual(
      service.get('exp_coffee'),
      { category: null, memo: 'Coffee with a client', receiptNote: null },
      'a refused edit changes nothing',
    );

    assert.throws(() => service.updateDetails('exp_sent', { memo: 'Changed' }), { status: 409, code: 'not_editable' }, 'a submitted expense');
    assert.throws(() => service.updateDetails('exp_done', { memo: 'Changed' }), { status: 409, code: 'not_editable' }, 'an approved expense');
    assert.equal(service.get('exp_sent').memo, 'Team lunch');

    assert.throws(() => service.updateDetails('exp_missing', { memo: 'Anything' }), { status: 404, code: 'not_found' });
    assert.throws(() => service.get('exp_missing'), { status: 404, code: 'not_found' });
  });

  it('submits an expense that has a category and a memo, stamping when, and refuses one that lacks either, is already approved or is missing', () => {
    const { service, spend } = setUp();
    spend('coffee', TOBIAS, 'needs_details', DETAILS);
    spend('no_category', TOBIAS, 'needs_details', { memo: 'Coffee with a client' });
    spend('no_memo', TOBIAS, 'needs_details', { category: 'meals' });
    spend('done', TOBIAS, 'approved', DETAILS);

    const submitted = service.submit('exp_coffee');
    assert.equal(submitted.status, 'submitted');
    assert.equal(submitted.submittedAt, NOW);
    assert.equal(submitted.transaction.id, 'txn_coffee');

    assert.throws(() => service.submit('exp_no_category'), { status: 422, code: 'missing_details' }, 'no category');
    assert.throws(() => service.submit('exp_no_memo'), { status: 422, code: 'missing_details' }, 'no memo');
    assert.equal(service.get('exp_no_memo').status, 'needs_details');

    assert.throws(() => service.submit('exp_done'), { status: 409, code: 'invalid_status_change' }, 'an approved expense cannot be submitted again');
    assert.throws(() => service.submit('exp_missing'), { status: 404, code: 'not_found' });
  });
});

// Feature: manager approve and reject
describe('expense service: after a rejection', () => {
  it('lets a rejected expense be edited and submitted again, clearing the old decision', () => {
    const { service, spend } = setUp();
    spend('lunch', TOBIAS, 'rejected', {
      category: 'meals', memo: 'Lunch', submittedAt: '2027-03-02T10:00:00.000Z',
      decidedAt: '2027-03-02T15:00:00.000Z', decidedBy: INES, decisionReason: 'Which client was this?',
    });

    service.updateDetails('exp_lunch', { memo: 'Lunch with the Lakeside buyer' });
    const resubmitted = service.submit('exp_lunch');

    assert.partialDeepStrictEqual(resubmitted, {
      status: 'submitted', category: 'meals', memo: 'Lunch with the Lakeside buyer', submittedAt: NOW,
      decidedAt: null, decidedBy: null, decisionReason: null,
    });
  });
});

// Feature: status filter
describe('expense service: status filter', () => {
  it('lists by person, team and status, and refuses a status that does not exist', () => {
    const { service, spend } = setUp();
    spend('tobias_new', TOBIAS, 'needs_details');
    spend('tobias_sent', TOBIAS, 'submitted');
    spend('cora_sent', CORA, 'submitted');
    const ids = (filters: Parameters<typeof service.list>[0]) => service.list(filters).map((expense) => expense.id).sort();

    // Filters arrive from the query string, where a missing one is null and an empty one is ''.
    assert.deepEqual(ids({ userId: null, teamId: null, status: null }), ['exp_cora_sent', 'exp_tobias_new', 'exp_tobias_sent']);
    assert.deepEqual(ids({ userId: TOBIAS, teamId: null, status: 'submitted' }), ['exp_tobias_sent']);
    assert.deepEqual(ids({ userId: null, teamId: 'team_ops', status: '' }), ['exp_cora_sent']);
    assert.throws(() => service.list({ status: 'paid' }), { status: 422, code: 'invalid_status' });
  });
});

// Feature: reversed transactions
describe('expense service: reversed transactions', () => {
  it('does not let an expense be submitted once its transaction is reversed', () => {
    const { service, transactions, spend } = setUp();
    spend('refunded', TOBIAS, 'needs_details', DETAILS);
    transactions.markReversed('txn_refunded', '2027-03-03T08:00:00.000Z');

    assert.throws(() => service.submit('exp_refunded'), { status: 409, code: 'transaction_reversed' });
    assert.equal(service.get('exp_refunded').status, 'needs_details');
  });
});
