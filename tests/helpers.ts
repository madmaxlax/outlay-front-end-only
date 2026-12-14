// Shared test setup. Every test gets its own in-memory database, so tests
// never touch data/outlay.db and never depend on each other.

import { openDatabase } from './node-database.ts';
import type { Database } from '../lib/db/connection.ts';
import { migrate } from '../lib/db/migrate.ts';
import type { Clock } from '../lib/config.ts';
import type { ExpenseStatus } from '../lib/domain/expense-status.ts';
import type { Expense, Role, Transaction } from '../lib/domain/types.ts';
import { createExpenseRepository } from '../lib/repositories/expenses.ts';
import { createTeamRepository } from '../lib/repositories/teams.ts';
import { createTransactionRepository } from '../lib/repositories/transactions.ts';
import { createUserRepository } from '../lib/repositories/users.ts';

/** A fresh, migrated, empty database. */
export function createTestDatabase(): Database {
  const db = openDatabase();
  migrate(db);
  return db;
}

/** A clock that always says the same moment. Default: noon UTC on 3 March 2027. */
export function fixedClock(iso: string = '2027-03-03T12:00:00.000Z'): Clock {
  return () => new Date(iso);
}

/**
 * A database with a small company in it, for tests that need people who spend.
 * Sales has a manager (Ines Marlow) and two employees (Tobias Reed, Abel Quist).
 * Operations has a manager (Petra Voss) and one employee (Cora Lind).
 * Ids are made from the name: usr_tobias_reed.
 */
export function createTestCompany() {
  const db = createTestDatabase();
  const teams = createTeamRepository(db);
  const users = createUserRepository(db);
  const transactions = createTransactionRepository(db);
  const expenses = createExpenseRepository(db);

  teams.insert({ id: 'team_sales', name: 'Sales', monthlyBudgetCents: 1_200_000 });
  teams.insert({ id: 'team_ops', name: 'Operations', monthlyBudgetCents: 800_000 });
  const people: Array<[name: string, role: Role, teamId: string, cardLast4: string | null]> = [
    ['Ines Marlow', 'manager', 'team_sales', null],
    ['Tobias Reed', 'employee', 'team_sales', '4821'],
    ['Abel Quist', 'employee', 'team_sales', '7730'],
    ['Petra Voss', 'manager', 'team_ops', null],
    ['Cora Lind', 'employee', 'team_ops', '1904'],
  ];
  for (const [name, role, teamId, cardLast4] of people) {
    const [first, last] = name.toLowerCase().split(' ');
    users.insert({ id: `usr_${first}_${last}`, name, email: `${first}.${last}@northwind.example`, role, teamId, cardLast4 });
  }

  /**
   * Stores a card transaction `txn_<key>` and its expense `exp_<key>` in the given status, and
   * returns both as stored. Unless `changes` says otherwise it is $12.50 on 2 March 2027 with no details.
   */
  function spend(
    key: string,
    userId: string,
    status: ExpenseStatus,
    changes: Partial<Expense> & { amountCents?: number; authorizedAt?: string } = {},
  ) {
    const { amountCents = 1250, authorizedAt = '2027-03-02T09:15:00.000Z', ...expenseFields } = changes;
    const transaction: Transaction = {
      id: `txn_${key}`, userId, merchant: 'HARBOR ST COFFEE #4', amountCents, currency: 'USD',
      status: 'authorized', authorizedAt, clearedAt: null, reversedAt: null,
    };
    const expense: Expense = {
      id: `exp_${key}`, transactionId: transaction.id, userId, category: null, memo: null, receiptNote: null,
      status, submittedAt: null, decidedAt: null, decidedBy: null, decisionReason: null, ...expenseFields,
    };
    transactions.insert(transaction);
    expenses.insert(expense);
    return { transaction, expense };
  }

  return { db, teams, users, transactions, expenses, spend };
}
