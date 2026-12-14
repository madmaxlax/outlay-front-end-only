// The app's back end, running in the browser tab. It opens SQLite in memory,
// seeds it, and wires the repositories and services by hand, as the full
// app's server did. Every page and component reaches it only through
// lib/api-client.ts. Nothing is saved: a reload starts again from the seed.

import { config, now } from './config.ts';
import type { Clock } from './config.ts';
import { inTransaction } from './db/connection.ts';
import type { Database } from './db/connection.ts';
import { openBrowserDatabase } from './db/browser-database.ts';
import { prepareDatabase } from './db/setup.ts';
import { createExpenseRepository } from './repositories/expenses.ts';
import { createTeamRepository } from './repositories/teams.ts';
import { createTransactionRepository } from './repositories/transactions.ts';
import { createUserRepository } from './repositories/users.ts';
import { createWebhookEventRepository } from './repositories/webhook-events.ts';
import { createApprovalService } from './services/approval-service.ts';
import { createBudgetService } from './services/budget-service.ts';
import { createCardEventService } from './services/card-event-service.ts';
import { createExpenseService } from './services/expense-service.ts';

/** Builds the repositories and the services on one database. */
export function buildApp(db: Database, clock: Clock = now) {
  const users = createUserRepository(db);
  const teams = createTeamRepository(db);
  const transactions = createTransactionRepository(db);
  const expenseRecords = createExpenseRepository(db);
  const webhookEvents = createWebhookEventRepository(db);

  const atomic = <T>(work: () => T): T => inTransaction(db, work);
  const cardEvents = createCardEventService({
    users, transactions, expenses: expenseRecords, webhookEvents, atomic, clock, secret: config.webhookSecret,
  });
  const expenses = createExpenseService({ expenses: expenseRecords, clock });
  const approvals = createApprovalService({ expenses: expenseRecords, users, clock });
  const budgets = createBudgetService({ teams, expenses: expenseRecords, clock });

  // The three repositories are here for the plain reads that have no rule to apply.
  return { users, teams, transactions, webhookEvents, cardEvents, expenses, approvals, budgets };
}

export type App = ReturnType<typeof buildApp>;

// One database per tab, opened on first use. Kept in module memory only, so a
// page reload throws it away and the next call seeds a fresh one.
let ready: Promise<App> | undefined;

export function getApp(): Promise<App> {
  ready ??= openBrowserDatabase().then((db) => {
    prepareDatabase(db);
    return buildApp(db);
  });
  return ready;
}
