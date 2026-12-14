// The only file the pages and components use to reach the back end. In the
// full app each function was one call to the HTTP API. Here the back end runs
// in the same browser tab (lib/browser-app.ts), so each function calls the
// service the route handler used to call, and returns the same JSON shape.
// The interfaces are that JSON. Money is text such as "12.50".

import { getApp } from './browser-app.ts';
import type { App } from './browser-app.ts';
import { buildEvents, stamp } from './card-feed.ts';
import { config, now } from './config.ts';
import { AppError } from './errors.ts';
import { toBudgetJson, toExpenseJson, toTeamJson, toUserJson } from './presenters.ts';
import { sign } from './signature.ts';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'employee' | 'manager';
  teamId: string;
  /** The last four digits of the person's card. Managers have none. */
  cardLast4: string | null;
}

export interface Team {
  id: string;
  name: string;
  monthlyBudget: string;
}

export interface Transaction {
  id: string;
  userId: string;
  /** The raw text from the card feed. */
  merchant: string;
  amount: string;
  currency: string;
  status: 'authorized' | 'cleared' | 'reversed';
  authorizedAt: string;
  clearedAt: string | null;
  reversedAt: string | null;
}

export interface Expense {
  id: string;
  transactionId: string;
  userId: string;
  category: string | null;
  memo: string | null;
  receiptNote: string | null;
  status: 'needs_details' | 'submitted' | 'approved' | 'rejected';
  submittedAt: string | null;
  decidedAt: string | null;
  /** The user id of the manager who approved or rejected it. */
  decidedBy: string | null;
  decisionReason: string | null;
  transaction: Transaction;
}

export interface Budget {
  teamId: string;
  /** YYYY-MM */
  month: string;
  budget: string;
  spent: string;
  pending: string;
  remaining: string;
}

/** The details an employee adds to an expense. */
export interface ExpenseDetails {
  category: string;
  memo: string;
  receiptNote: string;
}

export interface People {
  users: User[];
  teams: Team[];
}

/** What every failed call throws. It carries the API's own code and message. */
export class ApiError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

/**
 * Runs one call against the in-tab back end. The result goes through JSON, as
 * it would over HTTP, so a page never holds an object the back end still uses.
 * A refusal from a service becomes an ApiError with its code and message.
 */
async function call<T>(work: (app: App) => unknown): Promise<T> {
  let app: App;
  try {
    app = await getApp();
  } catch {
    throw new ApiError('network_error', "Can't start the Outlay demo database.");
  }
  try {
    return JSON.parse(JSON.stringify(work(app))) as T;
  } catch (err) {
    if (err instanceof AppError) throw new ApiError(err.code, err.message);
    console.error(err);
    throw new ApiError('internal_error', 'Something went wrong.');
  }
}

export function listUsers(): Promise<User[]> {
  return call((app) => app.users.list().map(toUserJson));
}

export function listTeams(): Promise<Team[]> {
  return call((app) => app.teams.list().map(toTeamJson));
}

/** Expenses, newest first. Only the filters that are given are applied. */
export function listExpenses(filters: { userId?: string; teamId?: string; status?: string } = {}): Promise<Expense[]> {
  return call((app) => app.expenses.list({
    userId: filters.userId || null,
    teamId: filters.teamId || null,
    status: filters.status || null,
  }).map(toExpenseJson));
}

export function updateExpense(id: string, details: ExpenseDetails): Promise<Expense> {
  const { category, memo, receiptNote } = details;
  return call((app) => toExpenseJson(app.expenses.updateDetails(id, { category, memo, receiptNote })));
}

export function submitExpense(id: string): Promise<Expense> {
  return call((app) => toExpenseJson(app.expenses.submit(id)));
}

export function approveExpense(id: string, managerId: string): Promise<Expense> {
  return call((app) => toExpenseJson(app.approvals.approve(id, { managerId })));
}

export function rejectExpense(id: string, managerId: string, reason: string): Promise<Expense> {
  return call((app) => toExpenseJson(app.approvals.reject(id, { managerId, reason })));
}

/** The current month's figures for one team. */
export function getTeamBudget(teamId: string): Promise<Budget> {
  return call((app) => toBudgetJson(app.budgets.getBudget(teamId, null)));
}

/** Everyone and every team. Each page reads them once, to know who is who. */
export async function loadPeople(): Promise<People> {
  const [users, teams] = await Promise.all([listUsers(), listTeams()]);
  return { users, teams };
}

/**
 * Plays the card feed for one purchase: a signed transaction.authorized event,
 * handed to the card-event service exactly as the webhook would have. The card
 * is `cardLast4` when given, otherwise any employee's card at random.
 */
export function swipeCard(cardLast4?: string): Promise<Expense> {
  return call((app) => {
    const cards = cardLast4 ? [cardLast4] : app.users.list().flatMap((user) => (user.cardLast4 ? [user.cardLast4] : []));
    const [planned] = buildEvents('mixed', 1, cards, Math.random);
    const event = stamp(planned, now);
    const rawBody = JSON.stringify(event);
    app.cardEvents.receive(rawBody, sign(rawBody, config.webhookSecret));
    const expense = app.expenses.list({ userId: null, teamId: null, status: null })
      .find((candidate) => candidate.transactionId === event.data.transactionId);
    return expense && toExpenseJson(expense);
  });
}
