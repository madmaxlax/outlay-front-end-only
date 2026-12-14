// Reads and writes the expenses table. An expense is the claim an employee
// makes for one card transaction, so it is always read together with that
// transaction. All SQL about expenses lives here, including the one sum
// behind the budget panel (totalsForTeam).

import type { Database } from '../db/connection.ts';
import type { Category } from '../domain/categories.ts';
import type { ExpenseStatus } from '../domain/expense-status.ts';
import type { Expense, ExpenseWithTransaction, TransactionStatus } from '../domain/types.ts';

// Both tables have user_id and status columns, so the transaction's columns
// are renamed with a tx_ prefix to keep the two apart. users is joined so
// that a list can be narrowed to one team.
const SELECT_EXPENSES = `
  SELECT
    expenses.*,
    transactions.user_id       AS tx_user_id,
    transactions.merchant      AS tx_merchant,
    transactions.amount_cents  AS tx_amount_cents,
    transactions.currency      AS tx_currency,
    transactions.status        AS tx_status,
    transactions.authorized_at AS tx_authorized_at,
    transactions.cleared_at    AS tx_cleared_at,
    transactions.reversed_at   AS tx_reversed_at
  FROM expenses
  JOIN transactions ON transactions.id = expenses.transaction_id
  JOIN users ON users.id = expenses.user_id`;

function toExpense(row: Record<string, unknown>): ExpenseWithTransaction {
  return {
    id: row.id as string,
    transactionId: row.transaction_id as string,
    userId: row.user_id as string,
    category: row.category as Category | null,
    memo: row.memo as string | null,
    receiptNote: row.receipt_note as string | null,
    status: row.status as ExpenseStatus,
    submittedAt: row.submitted_at as string | null,
    decidedAt: row.decided_at as string | null,
    decidedBy: row.decided_by as string | null,
    decisionReason: row.decision_reason as string | null,
    transaction: {
      id: row.transaction_id as string,
      userId: row.tx_user_id as string,
      merchant: row.tx_merchant as string,
      amountCents: row.tx_amount_cents as number,
      currency: row.tx_currency as string,
      status: row.tx_status as TransactionStatus,
      authorizedAt: row.tx_authorized_at as string,
      clearedAt: row.tx_cleared_at as string | null,
      reversedAt: row.tx_reversed_at as string | null,
    },
  };
}

export function createExpenseRepository(db: Database) {
  return {
    insert(expense: Expense): void {
      db.prepare(
        `INSERT INTO expenses
           (id, transaction_id, user_id, category, memo, receipt_note, status,
            submitted_at, decided_at, decided_by, decision_reason)
         VALUES
           (:id, :transactionId, :userId, :category, :memo, :receiptNote, :status,
            :submittedAt, :decidedAt, :decidedBy, :decisionReason)`,
      ).run({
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
      });
    },

    findById(id: string): ExpenseWithTransaction | null {
      const row = db.prepare(`${SELECT_EXPENSES} WHERE expenses.id = :id`).get({ id });
      return row ? toExpense(row) : null;
    },

    findByTransactionId(transactionId: string): ExpenseWithTransaction | null {
      const row = db.prepare(
        `${SELECT_EXPENSES} WHERE expenses.transaction_id = :transactionId`,
      ).get({ transactionId });
      return row ? toExpense(row) : null;
    },

    /** Newest transaction first. Each filter that is given narrows the list; none gives every expense. */
    list(filters: { userId?: string; teamId?: string; status?: ExpenseStatus } = {}): ExpenseWithTransaction[] {
      const conditions: string[] = [];
      const values: Record<string, string> = {};
      if (filters.userId) {
        conditions.push('expenses.user_id = :userId');
        values.userId = filters.userId;
      }
      if (filters.teamId) {
        conditions.push('users.team_id = :teamId');
        values.teamId = filters.teamId;
      }
      if (filters.status) {
        conditions.push('expenses.status = :status');
        values.status = filters.status;
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const rows = db.prepare(
        `${SELECT_EXPENSES}
         ${where}
         ORDER BY transactions.authorized_at DESC, expenses.id DESC`,
      ).all(values);
      return rows.map(toExpense);
    },

    updateDetails(
      id: string,
      details: { category: Category | null; memo: string | null; receiptNote: string | null },
    ): void {
      db.prepare(
        `UPDATE expenses
         SET category = :category, memo = :memo, receipt_note = :receiptNote
         WHERE id = :id`,
      ).run({ id, category: details.category, memo: details.memo, receiptNote: details.receiptNote });
    },

    /** A resubmission after a rejection starts clean: the earlier decision is wiped. */
    markSubmitted(id: string, submittedAt: string): void {
      db.prepare(
        `UPDATE expenses
         SET status = 'submitted', submitted_at = :submittedAt,
             decided_at = NULL, decided_by = NULL, decision_reason = NULL
         WHERE id = :id`,
      ).run({ id, submittedAt });
    },

    recordDecision(
      id: string,
      decision: {
        status: 'approved' | 'rejected';
        decidedAt: string;
        decidedBy: string;
        decisionReason: string | null;
      },
    ): void {
      db.prepare(
        `UPDATE expenses
         SET status = :status, decided_at = :decidedAt, decided_by = :decidedBy,
             decision_reason = :decisionReason
         WHERE id = :id`,
      ).run({
        id,
        status: decision.status,
        decidedAt: decision.decidedAt,
        decidedBy: decision.decidedBy,
        decisionReason: decision.decisionReason,
      });
    },

    /**
     * The two budget sums for one team, for transactions authorized from fromIso up to
     * (not including) toIso. Approved is spent; needs_details and submitted are pending;
     * rejected counts in neither.
     */
    totalsForTeam(teamId: string, fromIso: string, toIso: string): { approvedCents: number; pendingCents: number } {
      // Reversed transactions leave every budget figure.
      const row = db.prepare(
        `SELECT
           SUM(CASE WHEN expenses.status = 'approved'
                    THEN transactions.amount_cents ELSE 0 END) AS approved_cents,
           SUM(CASE WHEN expenses.status IN ('needs_details', 'submitted')
                    THEN transactions.amount_cents ELSE 0 END) AS pending_cents
         FROM expenses
         JOIN transactions ON transactions.id = expenses.transaction_id
         JOIN users ON users.id = expenses.user_id
         WHERE users.team_id = :teamId
           AND transactions.authorized_at >= :fromIso
           AND transactions.authorized_at < :toIso
           AND transactions.status != 'reversed'`,
      ).get({ teamId, fromIso, toIso });
      // SUM over no rows is NULL, which is a zero total here.
      return {
        approvedCents: (row?.approved_cents as number | null | undefined) ?? 0,
        pendingCents: (row?.pending_cents as number | null | undefined) ?? 0,
      };
    },
  };
}

export type ExpenseRepository = ReturnType<typeof createExpenseRepository>;
