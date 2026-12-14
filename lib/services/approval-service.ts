// The manager's side of an expense: approve it, or reject it with a reason.
// Each rule is one `if (...) throw` line, in the order it is checked, so the
// answer to "why can't I approve this?" is the first line that fires.
// Known limit 3: nothing here sends a notification of any kind. A decision is
// saved and that is all: the employee sees it the next time their own list loads.

import type { Clock } from '../config.ts';
import { canMove } from '../domain/expense-status.ts';
import type { ExpenseWithTransaction, User } from '../domain/types.ts';
import { conflict, forbidden, invalid, notFound } from '../errors.ts';
import type { ExpenseRepository } from '../repositories/expenses.ts';
import type { UserRepository } from '../repositories/users.ts';

const MAX_REASON_LENGTH = 500;

export function createApprovalService(deps: { expenses: ExpenseRepository; users: UserRepository; clock: Clock }) {
  const { expenses, users, clock } = deps;

  function find(expenseId: string): ExpenseWithTransaction {
    const expense = expenses.findById(expenseId);
    if (!expense) throw notFound('Expense');
    return expense;
  }

  /** The checks approve and reject share: who is deciding, and whether this expense can be decided now. */
  function checkDecision(
    expenseId: string,
    managerId: unknown,
    decision: 'approved' | 'rejected',
  ): { expense: ExpenseWithTransaction; manager: User } {
    const expense = find(expenseId);

    if (typeof managerId !== 'string') {
      throw invalid('missing_manager', 'managerId is required: it says which manager is making the decision.');
    }
    const manager = users.findById(managerId);
    if (!manager) throw invalid('unknown_manager', `No user has the id "${managerId}".`);
    if (manager.role !== 'manager') {
      throw forbidden('not_team_manager', `Only a manager can decide an expense. ${manager.name} is not a manager.`);
    }
    // The owner always exists: the database refuses an expense without one.
    const owner = users.findById(expense.userId);
    if (manager.teamId !== owner?.teamId) {
      throw forbidden(
        'not_team_manager',
        `A manager can decide only their own team's expenses. ${manager.name} does not manage this employee's team.`,
      );
    }

    if (!canMove(expense.status, decision)) {
      throw conflict(
        'invalid_status_change',
        `Only a submitted expense can be ${decision}. This one is ${expense.status}.`,
      );
    }
    return { expense, manager };
  }

  return {
    approve(expenseId: string, input: { managerId?: unknown }): ExpenseWithTransaction {
      const { expense, manager } = checkDecision(expenseId, input.managerId, 'approved');
      if (expense.transaction.status === 'reversed') {
        throw conflict(
          'transaction_reversed',
          'The card transaction behind this expense was reversed, so it cannot be approved. It can still be rejected.',
        );
      }

      expenses.recordDecision(expenseId, {
        status: 'approved',
        decidedAt: clock().toISOString(),
        decidedBy: manager.id,
        decisionReason: null,
      });
      return find(expenseId);
    },

    reject(expenseId: string, input: { managerId?: unknown; reason?: unknown }): ExpenseWithTransaction {
      const { manager } = checkDecision(expenseId, input.managerId, 'rejected');
      const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
      if (reason === '' || reason.length > MAX_REASON_LENGTH) {
        throw invalid(
          'missing_reason',
          `A rejection needs a reason of 1 to ${MAX_REASON_LENGTH} characters, so the employee knows what to fix.`,
        );
      }

      expenses.recordDecision(expenseId, {
        status: 'rejected',
        decidedAt: clock().toISOString(),
        decidedBy: manager.id,
        decisionReason: reason,
      });
      return find(expenseId);
    },
  };
}

export type ApprovalService = ReturnType<typeof createApprovalService>;
