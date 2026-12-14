// The shapes every layer shares. Repositories return these records,
// services work on them, and routes turn them into JSON.
// Money is always whole cents here (see money.ts).

import type { Category } from './categories.ts';
import type { ExpenseStatus } from './expense-status.ts';

export type Role = 'employee' | 'manager';

export type TransactionStatus = 'authorized' | 'cleared' | 'reversed';

export interface Team {
  id: string;
  name: string;
  /** Known limit 2: one number per team. No history, no per-category split. */
  monthlyBudgetCents: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamId: string;
  /** Last four digits of the person's card. Managers in the seed data have no card. */
  cardLast4: string | null;
}

export interface Transaction {
  id: string;
  userId: string;
  /** Known limit 1: raw text from the card feed. No merchant ID, no category. */
  merchant: string;
  amountCents: number;
  currency: string;
  status: TransactionStatus;
  authorizedAt: string;
  clearedAt: string | null;
  reversedAt: string | null;
}

export interface Expense {
  id: string;
  transactionId: string;
  userId: string;
  category: Category | null;
  memo: string | null;
  receiptNote: string | null;
  status: ExpenseStatus;
  submittedAt: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  decisionReason: string | null;
}

/** An expense is always read together with the card transaction behind it. */
export interface ExpenseWithTransaction extends Expense {
  transaction: Transaction;
}

export type WebhookOutcome =
  | 'accepted'
  | 'ignored'
  | 'rejected_signature'
  | 'rejected_invalid'
  | 'rejected_unknown_card'
  | 'rejected_unknown_transaction';

export interface WebhookEvent {
  /** The event's own id, as sent by the card feed. */
  id: string;
  type: string;
  receivedAt: string;
  /** The raw request body, kept as text. */
  payload: string;
  outcome: WebhookOutcome;
}

export interface TeamBudget {
  teamId: string;
  /** YYYY-MM */
  month: string;
  budgetCents: number;
  spentCents: number;
  pendingCents: number;
  remainingCents: number;
}
