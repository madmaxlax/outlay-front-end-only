// The employee's side of an expense: list, read, fill in the details, submit.
// Each rule is one `if (...) throw` line, in the order it is checked, so the
// answer to "why can't I submit this?" is the first line that fires.
// Nothing here sends a notification: a submitted expense waits in the
// manager's approval queue until the manager looks.

import type { Clock } from '../config.ts';
import { CATEGORIES, isCategory } from '../domain/categories.ts';
import { EXPENSE_STATUSES, canMove, isEditable, isExpenseStatus } from '../domain/expense-status.ts';
import type { ExpenseWithTransaction } from '../domain/types.ts';
import { conflict, invalid, notFound } from '../errors.ts';
import type { ExpenseRepository } from '../repositories/expenses.ts';

const MAX_TEXT_LENGTH = 500;

/** A memo or receipt note as it will be stored: trimmed, and null when nothing is left. */
function cleanText(value: unknown, field: string): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') throw invalid('invalid_field', `${field} must be text.`);
  const text = value.trim();
  if (text.length > MAX_TEXT_LENGTH) {
    throw invalid('invalid_field', `${field} can be at most ${MAX_TEXT_LENGTH} characters. This one is ${text.length}.`);
  }
  return text === '' ? null : text;
}

export function createExpenseService(deps: { expenses: ExpenseRepository; clock: Clock }) {
  const { expenses, clock } = deps;

  function find(id: string): ExpenseWithTransaction {
    const expense = expenses.findById(id);
    if (!expense) throw notFound('Expense');
    return expense;
  }

  return {
    /** Filters arrive straight from the query string. An empty or missing filter does not narrow the list. */
    list(filters: { userId?: string | null; teamId?: string | null; status?: string | null }): ExpenseWithTransaction[] {
      const status = filters.status || undefined;
      if (status !== undefined && !isExpenseStatus(status)) {
        throw invalid('invalid_status', `status must be one of: ${EXPENSE_STATUSES.join(', ')}. Got "${status}".`);
      }
      return expenses.list({
        userId: filters.userId || undefined,
        teamId: filters.teamId || undefined,
        status,
      });
    },

    get(id: string): ExpenseWithTransaction {
      return find(id);
    },

    /** Changes only the fields that were sent. A field sent as null is cleared. */
    updateDetails(
      id: string,
      input: { category?: unknown; memo?: unknown; receiptNote?: unknown },
    ): ExpenseWithTransaction {
      const expense = find(id);
      if (!isEditable(expense.status)) {
        throw conflict(
          'not_editable',
          `Details can change only while an expense needs details or after it was rejected. This one is ${expense.status}.`,
        );
      }

      const details = { category: expense.category, memo: expense.memo, receiptNote: expense.receiptNote };
      const category = input.category;
      if (category !== undefined) {
        if (category !== null && !isCategory(category)) {
          throw invalid('invalid_category', `category must be one of: ${CATEGORIES.join(', ')}.`);
        }
        details.category = category;
      }
      if (input.memo !== undefined) details.memo = cleanText(input.memo, 'memo');
      if (input.receiptNote !== undefined) details.receiptNote = cleanText(input.receiptNote, 'receiptNote');

      expenses.updateDetails(id, details);
      return find(id);
    },

    submit(id: string): ExpenseWithTransaction {
      const expense = find(id);
      if (!canMove(expense.status, 'submitted')) {
        throw conflict(
          'invalid_status_change',
          `Only an expense that needs details or was rejected can be submitted. This one is ${expense.status}.`,
        );
      }
      if (expense.transaction.status === 'reversed') {
        throw conflict(
          'transaction_reversed',
          'The card transaction behind this expense was reversed, so there is nothing to claim and it cannot be submitted.',
        );
      }
      if (!expense.category || !expense.memo) {
        throw invalid('missing_details', 'An expense needs a category and a memo before it can be submitted.');
      }

      // markSubmitted also wipes an earlier rejection, so a resubmitted expense reaches the manager clean.
      expenses.markSubmitted(id, clock().toISOString());
      return find(id);
    },
  };
}

export type ExpenseService = ReturnType<typeof createExpenseService>;
