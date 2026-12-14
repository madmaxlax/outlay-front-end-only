// The seed data: what a new database holds the first time the app starts.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { seed } from '../../lib/db/seed.ts';
import type { ExpenseWithTransaction } from '../../lib/domain/types.ts';
import { createExpenseRepository } from '../../lib/repositories/expenses.ts';
import { createTeamRepository } from '../../lib/repositories/teams.ts';
import { createTransactionRepository } from '../../lib/repositories/transactions.ts';
import { createUserRepository } from '../../lib/repositories/users.ts';
import { createTestDatabase } from '../helpers.ts';

const THIRD_OF_MARCH = new Date('2027-03-03T12:00:00.000Z');
const FIRST_OF_MARCH = new Date('2027-03-01T00:30:00.000Z');

function seededAsOf(today: Date) {
  const db = createTestDatabase();
  seed(db, today);
  return {
    teams: createTeamRepository(db),
    users: createUserRepository(db),
    transactions: createTransactionRepository(db),
    expenses: createExpenseRepository(db),
  };
}

function inMonth(expenses: ExpenseWithTransaction[], month: string): ExpenseWithTransaction[] {
  return expenses.filter((expense) => expense.transaction.authorizedAt.startsWith(month));
}

// Feature: set-up
describe('seed', () => {
  it('creates Sales and Operations with their budgets, each with one manager and four employees', () => {
    const { teams, users } = seededAsOf(THIRD_OF_MARCH);

    assert.deepEqual(teams.list(), [
      { id: 'team_ops', name: 'Operations', monthlyBudgetCents: 800_000 },
      { id: 'team_sales', name: 'Sales', monthlyBudgetCents: 1_200_000 },
    ]);

    const people = users.list();
    for (const teamId of ['team_sales', 'team_ops']) {
      const team = people.filter((person) => person.teamId === teamId);
      assert.equal(team.filter((person) => person.role === 'manager').length, 1);
      assert.equal(team.filter((person) => person.role === 'employee').length, 4);
    }
    assert.ok(people.every((person) => person.email.endsWith('@northwind.example')));
    assert.ok(people.filter((person) => person.role === 'manager').every((manager) => manager.cardLast4 === null));

    const cards = people.filter((person) => person.role === 'employee').map((employee) => employee.cardLast4);
    assert.ok(cards.every((card) => card !== null && /^\d{4}$/.test(card)));
    assert.equal(new Set(cards).size, 8);
    assert.ok(cards.includes('4821'), 'the card in the contract\'s webhook example belongs to someone');
  });

  it('spreads about forty transactions over last month and this month, giving every employee a form to fill in and every manager a queue', () => {
    const { users, transactions, expenses } = seededAsOf(THIRD_OF_MARCH);
    const allTransactions = transactions.list();
    const allExpenses = expenses.list();

    assert.ok(allTransactions.length >= 36 && allTransactions.length <= 44, `got ${allTransactions.length}`);
    assert.equal(allExpenses.length, allTransactions.length);
    for (const transaction of allTransactions) {
      assert.ok(expenses.findByTransactionId(transaction.id), `${transaction.id} has no expense`);
    }

    const february = inMonth(allExpenses, '2027-02').length;
    const march = inMonth(allExpenses, '2027-03').length;
    assert.ok(february > 0 && march > 0);
    assert.equal(february + march, allExpenses.length);

    const merchants = new Set(allTransactions.map((transaction) => transaction.merchant));
    for (const spelling of ['HARBOR ST COFFEE #4', 'Harbor Street Coffee', 'POS*HARBORSTCOFFEE']) {
      assert.ok(merchants.has(spelling), `no transaction at "${spelling}"`);
    }

    for (const employee of users.list().filter((person) => person.role === 'employee')) {
      const waiting = expenses.list({ userId: employee.id }).filter((expense) => expense.status === 'needs_details');
      assert.ok(waiting.length >= 1, `${employee.name} has nothing in needs_details`);
    }
    for (const teamId of ['team_sales', 'team_ops']) {
      const queue = inMonth(expenses.list({ teamId }), '2027-03').filter((expense) => expense.status === 'submitted');
      assert.ok(queue.length >= 3, `${teamId} has ${queue.length} submitted expenses in March`);
    }
  });

  it('dates nothing after today and keeps each expense in order, even on the 1st, and gives the same rows for the same today', () => {
    for (const today of [THIRD_OF_MARCH, FIRST_OF_MARCH]) {
      const { expenses } = seededAsOf(today);
      const allExpenses = expenses.list();
      assert.ok(inMonth(allExpenses, '2027-02').length > 0 && inMonth(allExpenses, '2027-03').length > 0);

      for (const expense of allExpenses) {
        const { authorizedAt, clearedAt, reversedAt } = expense.transaction;
        const { submittedAt, decidedAt } = expense;
        for (const time of [authorizedAt, clearedAt, reversedAt, submittedAt, decidedAt]) {
          assert.ok(time === null || time <= today.toISOString(), `${expense.id} has ${time}, after today`);
        }
        if (submittedAt !== null) assert.ok(authorizedAt < submittedAt, `${expense.id} was submitted too early`);
        if (decidedAt !== null) assert.ok(submittedAt !== null && submittedAt < decidedAt, `${expense.id} was decided too early`);
      }
    }

    const first = seededAsOf(THIRD_OF_MARCH);
    const second = seededAsOf(THIRD_OF_MARCH);
    assert.deepEqual(first.expenses.list(), second.expenses.list(), 'the same today gives the same expenses');
    assert.deepEqual(first.transactions.list(), second.transactions.list(), 'and the same transactions');
  });
});
