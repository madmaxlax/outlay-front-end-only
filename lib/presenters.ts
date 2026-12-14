// Turns the app's records into the JSON the API sends. Every field is listed
// by name, so a new database column never reaches the wire by accident.
// Money leaves as a two-decimal string and loses its "Cents" suffix.

import { formatAmount } from './domain/money.ts';
import type { ExpenseWithTransaction, Team, TeamBudget, Transaction, User } from './domain/types.ts';

export function toUserJson(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    teamId: user.teamId,
    cardLast4: user.cardLast4,
  };
}

export function toTeamJson(team: Team) {
  return {
    id: team.id,
    name: team.name,
    monthlyBudget: formatAmount(team.monthlyBudgetCents),
  };
}

export function toBudgetJson(budget: TeamBudget) {
  return {
    teamId: budget.teamId,
    month: budget.month,
    budget: formatAmount(budget.budgetCents),
    spent: formatAmount(budget.spentCents),
    pending: formatAmount(budget.pendingCents),
    remaining: formatAmount(budget.remainingCents),
  };
}

export function toTransactionJson(transaction: Transaction) {
  return {
    id: transaction.id,
    userId: transaction.userId,
    merchant: transaction.merchant,
    amount: formatAmount(transaction.amountCents),
    currency: transaction.currency,
    status: transaction.status,
    authorizedAt: transaction.authorizedAt,
    clearedAt: transaction.clearedAt,
    reversedAt: transaction.reversedAt,
  };
}

export function toExpenseJson(expense: ExpenseWithTransaction) {
  return {
    id: expense.id,
    transactionId: expense.transactionId,
    userId: expense.userId,
    category: expense.category,
    memo: expense.memo,
    receiptNote: expense.receiptNote,
    status: expense.status,
    submittedAt: expense.submittedAt,
    decidedAt: expense.decidedAt,
    decidedBy: expense.decidedBy,
    decisionReason: expense.decisionReason,
    transaction: toTransactionJson(expense.transaction),
  };
}
