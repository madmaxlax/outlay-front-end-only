// The pure helpers in lib/display.ts that the pages and components share.
// They work on the text the API sends and need no browser.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Budget, Expense, User } from '../../lib/api-client.ts';
import { barShares, canSubmit, formatCategory, formatDate, formatMoney, formatMonth, groupExpenses, viewHref } from '../../lib/display.ts';

/** An expense with just the fields the grouping reads. */
function expense(id: string, status: string, authorizedAt: string, transactionStatus: string = 'cleared'): Expense {
  return { id, status, transaction: { status: transactionStatus, authorizedAt } } as Expense;
}

/** The groups as [key, ids] pairs, which is all these tests compare. */
function groupedIds(expenses: Expense[]) {
  return groupExpenses(expenses).map((group) => [group.key, group.expenses.map((item) => item.id)]);
}

// Feature: set-up
describe('display formatters', () => {
  it('formats money, dates, months and categories straight from the text the API sends', () => {
    assert.equal(formatMoney('12.50'), '$12.50');
    assert.equal(formatMoney('12000.00'), '$12,000.00');
    assert.equal(formatMoney('1234567.89'), '$1,234,567.89');
    assert.equal(formatMoney('0.05'), '$0.05');
    assert.equal(formatMoney('-1250.75'), '-$1,250.75');

    // Dates and months are shown in UTC whatever time zone the laptop is in.
    assert.equal(formatDate('2027-03-03T14:02:11.000Z'), 'Mar 3, 14:02 UTC');
    // Late evening in the Americas on 28 February is already March in UTC.
    assert.equal(formatDate('2027-03-01T00:30:00.000Z'), 'Mar 1, 00:30 UTC');
    assert.equal(formatMonth('2027-03'), 'March 2027');

    assert.equal(formatCategory('client_entertainment'), 'Client entertainment');
    assert.equal(formatCategory(null), 'No category');
  });

  it("gives an employee the employee view's address and a manager the manager view's", () => {
    const marcus = { id: 'usr_marcus_bell', role: 'employee' } as User;
    const deepa = { id: 'usr_deepa_krishnan', role: 'manager' } as User;

    assert.equal(viewHref(marcus), '/employee?user=usr_marcus_bell');
    assert.equal(viewHref(deepa), '/manager?user=usr_deepa_krishnan');
  });
});

// Feature: employee details and submit
describe('groupExpenses', () => {
  it('puts each expense in the group for its status, in the fixed order, newest first', () => {
    const groups = groupedIds([
      expense('approved_old', 'approved', '2027-02-20T10:00:00.000Z'),
      expense('needs_old', 'needs_details', '2027-03-01T09:00:00.000Z'),
      expense('rejected', 'rejected', '2027-02-27T08:00:00.000Z'),
      expense('needs_new', 'needs_details', '2027-03-03T14:02:11.000Z', 'authorized'),
      expense('submitted', 'submitted', '2027-03-02T18:45:00.000Z'),
      expense('approved_new', 'approved', '2027-03-01T11:00:00.000Z'),
    ]);

    assert.deepEqual(groups, [
      ['needs_details', ['needs_new', 'needs_old']],
      ['rejected', ['rejected']],
      ['submitted', ['submitted']],
      ['approved', ['approved_new', 'approved_old']],
      ['reversed', []],
    ]);
  });
});

// Feature: employee details and submit
describe('canSubmit', () => {
  it('lets a new expense be submitted once it has a category and a memo that is more than spaces', () => {
    const fresh = { status: 'needs_details', category: null, memo: null, receiptNote: null } as Expense;

    assert.equal(canSubmit({ category: '', memo: '', receiptNote: '' }, fresh), false);
    assert.equal(canSubmit({ category: 'meals', memo: '   ', receiptNote: '' }, fresh), false);
    assert.equal(canSubmit({ category: '', memo: 'Team lunch', receiptNote: '' }, fresh), false);
    assert.equal(canSubmit({ category: 'meals', memo: 'Team lunch', receiptNote: '' }, fresh), true, 'a receipt note is optional');
  });
});

// Feature: manager approve and reject
describe('canSubmit after a rejection', () => {
  it('lets a rejected expense be resubmitted only after something was changed', () => {
    const rejected = { status: 'rejected', category: 'meals', memo: 'Coffee', receiptNote: null } as Expense;

    assert.equal(canSubmit({ category: 'meals', memo: 'Coffee', receiptNote: '' }, rejected), false);
    assert.equal(canSubmit({ category: 'meals', memo: 'Coffee ', receiptNote: '' }, rejected), false, 'a trailing space is not an edit');
    assert.equal(canSubmit({ category: 'meals', memo: 'Coffee with the Kestrel Foods buyer', receiptNote: '' }, rejected), true);
    assert.equal(canSubmit({ category: 'meals', memo: 'Coffee', receiptNote: 'Photo sent' }, rejected), true);
    assert.equal(canSubmit({ category: '', memo: 'Coffee', receiptNote: '' }, rejected), false, 'a category is still required');
  });
});

// Feature: budget
describe('barShares', () => {
  it('gives spent and pending their share of the budget bar, and the whole bar between them once nothing remains', () => {
    const budget = (spent: string, pending: string, remaining: string) =>
      ({ teamId: 'team_sales', month: '2027-03', budget: '12000.00', spent, pending, remaining }) as Budget;

    assert.deepEqual(barShares(budget('3000.00', '1500.00', '7500.00')), { spent: 25, pending: 12.5 });
    assert.deepEqual(barShares(budget('0.00', '0.00', '12000.00')), { spent: 0, pending: 0 });
    assert.deepEqual(barShares(budget('9000.00', '6000.00', '-3000.00')), { spent: 60, pending: 40 });
  });
});

// Feature: reversed transactions
describe('groupExpenses with reversed charges', () => {
  it('puts an expense whose charge was reversed in the last group, whatever its own status', () => {
    const groups = groupedIds([
      expense('needs_old', 'needs_details', '2027-03-01T09:00:00.000Z'),
      expense('submitted_reversed', 'submitted', '2027-03-02T12:00:00.000Z', 'reversed'),
      expense('needs_reversed', 'needs_details', '2027-03-01T16:30:00.000Z', 'reversed'),
      expense('submitted', 'submitted', '2027-03-02T18:45:00.000Z'),
    ]);

    assert.deepEqual(groups, [
      ['needs_details', ['needs_old']],
      ['rejected', []],
      ['submitted', ['submitted']],
      ['approved', []],
      ['reversed', ['submitted_reversed', 'needs_reversed']],
    ]);
  });
});
