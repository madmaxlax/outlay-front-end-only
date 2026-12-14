// The budget service: the four figures on the manager's budget panel.
// These tests also cover the one sum behind it, expenses.totalsForTeam.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBudgetService } from '../../lib/services/budget-service.ts';
import { createTestCompany, fixedClock } from '../helpers.ts';

const TOBIAS = 'usr_tobias_reed'; // Sales, budget $12,000
const ABEL = 'usr_abel_quist'; // Sales
const CORA = 'usr_cora_lind'; // Operations, budget $8,000

/** The clock says 3 March 2027. */
function setUp() {
  const { teams, transactions, expenses, spend } = createTestCompany();
  const service = createBudgetService({ teams, expenses, clock: fixedClock('2027-03-03T12:00:00.000Z') });
  return { service, transactions, spend };
}

// Feature: budget
describe('budget service', () => {
  it('counts approved as spent and unfinished expenses as pending, and takes both from the budget', () => {
    const { service, spend } = setUp();
    spend('approved', TOBIAS, 'approved', { amountCents: 10_000 });
    spend('approved_too', ABEL, 'approved', { amountCents: 2_500 });
    spend('new', TOBIAS, 'needs_details', { amountCents: 400 });
    spend('sent', ABEL, 'submitted', { amountCents: 30 });
    spend('rejected', TOBIAS, 'rejected', { amountCents: 70_000 });
    spend('ops_approved', CORA, 'approved', { amountCents: 790_000 });
    spend('ops_sent', CORA, 'submitted', { amountCents: 25_000 });

    assert.deepEqual(
      service.getBudget('team_sales', '2027-03'),
      {
        teamId: 'team_sales', month: '2027-03',
        budgetCents: 1_200_000, spentCents: 12_500, pendingCents: 430, remainingCents: 1_187_070,
      },
      'the rejected expense and the other team count toward nothing',
    );
    assert.deepEqual(
      service.getBudget('team_ops', '2027-03'),
      {
        teamId: 'team_ops', month: '2027-03',
        budgetCents: 800_000, spentCents: 790_000, pendingCents: 25_000, remainingCents: -15_000,
      },
      'Operations has claimed more than its budget, so remaining is below zero',
    );
  });

  it('uses the clock\'s month when none is given and any other month that is asked for, and refuses a month or a team that does not exist', () => {
    const { service, spend } = setUp();
    spend('last_of_feb', TOBIAS, 'approved', { authorizedAt: '2027-02-28T23:59:59.999Z', amountCents: 1 });
    spend('first_of_march', TOBIAS, 'approved', { authorizedAt: '2027-03-01T00:00:00.000Z', amountCents: 20 });
    spend('last_of_december', TOBIAS, 'submitted', { authorizedAt: '2027-12-31T23:59:59.999Z', amountCents: 300 });
    spend('first_of_january', TOBIAS, 'submitted', { authorizedAt: '2028-01-01T00:00:00.000Z', amountCents: 4_000 });

    // A month runs from its first instant up to, but not including, the first instant of the next.
    assert.partialDeepStrictEqual(service.getBudget('team_sales', null), { month: '2027-03', spentCents: 20, pendingCents: 0 });
    assert.partialDeepStrictEqual(
      service.getBudget('team_sales', '2027-02'),
      { month: '2027-02', budgetCents: 1_200_000, spentCents: 1, remainingCents: 1_199_999 },
      'February is measured against the same budget number as every other month',
    );
    assert.partialDeepStrictEqual(service.getBudget('team_sales', '2027-12'), { spentCents: 0, pendingCents: 300 });
    assert.partialDeepStrictEqual(
      service.getBudget('team_sales', '2027-06'),
      { spentCents: 0, pendingCents: 0, remainingCents: 1_200_000 },
      'a month with no spending has the whole budget left',
    );

    for (const month of ['2027-13', '2027-00', 'March', '2027-3']) {
      assert.throws(() => service.getBudget('team_sales', month), { status: 422, code: 'invalid_month' }, `month: ${month}`);
    }
    assert.throws(() => service.getBudget('team_missing', null), { status: 404, code: 'not_found' });
  });
});

// Feature: reversed transactions
describe('budget service: reversed transactions', () => {
  it('counts a reversed transaction toward nothing', () => {
    const { service, transactions, spend } = setUp();
    spend('approved', TOBIAS, 'approved', { amountCents: 10_000 });
    spend('reversed_approved', TOBIAS, 'approved', { amountCents: 50_000 });
    spend('reversed_sent', ABEL, 'submitted', { amountCents: 60_000 });
    transactions.markReversed('txn_reversed_approved', '2027-03-03T08:00:00.000Z');
    transactions.markReversed('txn_reversed_sent', '2027-03-03T08:00:00.000Z');

    assert.partialDeepStrictEqual(service.getBudget('team_sales', '2027-03'), {
      spentCents: 10_000, pendingCents: 0, remainingCents: 1_190_000,
    });
  });
});
