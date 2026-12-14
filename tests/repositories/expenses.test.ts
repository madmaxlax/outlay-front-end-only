// The expenses repository: expenses read together with their transaction,
// and the list filters. Its updates and the team totals are tested through
// the services that call them (expense, approval and budget), on the same
// real SQL.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createTestCompany } from '../helpers.ts';

const TOBIAS = 'usr_tobias_reed';
const ABEL = 'usr_abel_quist';
const CORA = 'usr_cora_lind';

/** Four expenses on four days: Tobias (Sales) on the 1st and 4th, Cora (Operations) on the 2nd, Abel (Sales) on the 3rd. */
function setUp() {
  const { expenses, spend } = createTestCompany();
  const first = spend('tobias_new', TOBIAS, 'needs_details', { authorizedAt: '2027-03-01T08:00:00.000Z' });
  spend('cora_sent', CORA, 'submitted', { authorizedAt: '2027-03-02T08:00:00.000Z' });
  spend('abel_sent', ABEL, 'submitted', { authorizedAt: '2027-03-03T08:00:00.000Z' });
  spend('tobias_sent', TOBIAS, 'submitted', { authorizedAt: '2027-03-04T08:00:00.000Z' });
  const ids = (filters?: Parameters<typeof expenses.list>[0]) => expenses.list(filters).map((expense) => expense.id);
  return { expenses, first, ids };
}

// Feature: set-up
describe('expenses repository', () => {
  it('reads an expense with its transaction, and lists expenses newest first for everyone, one person or one team', () => {
    const { expenses, first, ids } = setUp();
    const stored = { ...first.expense, transaction: first.transaction };

    assert.deepEqual(expenses.findById('exp_tobias_new'), stored, 'found by its own id');
    assert.deepEqual(expenses.findByTransactionId('txn_tobias_new'), stored, 'found by the id of its transaction');
    assert.equal(expenses.findById('exp_missing'), null);
    assert.equal(expenses.findByTransactionId('txn_missing'), null);

    assert.deepEqual(ids(), ['exp_tobias_sent', 'exp_abel_sent', 'exp_cora_sent', 'exp_tobias_new'], 'newest card use first');
    assert.deepEqual(ids({ userId: TOBIAS }), ['exp_tobias_sent', 'exp_tobias_new']);
    assert.deepEqual(ids({ teamId: 'team_sales' }), ['exp_tobias_sent', 'exp_abel_sent', 'exp_tobias_new']);
    assert.deepEqual(ids({ userId: TOBIAS, teamId: 'team_ops' }), [], 'Tobias is not in Operations');
  });
});

// Feature: status filter
describe('expenses repository: status filter', () => {
  it('narrows the list by status, alone or together with a person and a team', () => {
    const { ids } = setUp();

    assert.deepEqual(ids({ status: 'submitted' }), ['exp_tobias_sent', 'exp_abel_sent', 'exp_cora_sent']);
    assert.deepEqual(ids({ status: 'needs_details' }), ['exp_tobias_new']);
    assert.deepEqual(ids({ teamId: 'team_sales', status: 'submitted' }), ['exp_tobias_sent', 'exp_abel_sent']);
    assert.deepEqual(ids({ userId: TOBIAS, teamId: 'team_sales', status: 'submitted' }), ['exp_tobias_sent']);
  });
});
