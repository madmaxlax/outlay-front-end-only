// Reads and writes the transactions table: one row per card transaction, as
// the card feed reported it. A transaction is authorized first, then either
// cleared or reversed. All SQL about transactions lives here.

import type { Database } from '../db/connection.ts';
import type { Transaction, TransactionStatus } from '../domain/types.ts';

function toTransaction(row: Record<string, unknown>): Transaction {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    merchant: row.merchant as string,
    amountCents: row.amount_cents as number,
    currency: row.currency as string,
    status: row.status as TransactionStatus,
    authorizedAt: row.authorized_at as string,
    clearedAt: row.cleared_at as string | null,
    reversedAt: row.reversed_at as string | null,
  };
}

export function createTransactionRepository(db: Database) {
  return {
    insert(transaction: Transaction): void {
      db.prepare(
        `INSERT INTO transactions
           (id, user_id, merchant, amount_cents, currency, status, authorized_at, cleared_at, reversed_at)
         VALUES
           (:id, :userId, :merchant, :amountCents, :currency, :status, :authorizedAt, :clearedAt, :reversedAt)`,
      ).run({
        id: transaction.id,
        userId: transaction.userId,
        merchant: transaction.merchant,
        amountCents: transaction.amountCents,
        currency: transaction.currency,
        status: transaction.status,
        authorizedAt: transaction.authorizedAt,
        clearedAt: transaction.clearedAt,
        reversedAt: transaction.reversedAt,
      });
    },

    findById(id: string): Transaction | null {
      const row = db.prepare('SELECT * FROM transactions WHERE id = :id').get({ id });
      return row ? toTransaction(row) : null;
    },

    /** Newest first. With a userId, only that person's transactions. */
    list(filters: { userId?: string } = {}): Transaction[] {
      const where = filters.userId ? 'WHERE user_id = :userId' : '';
      const values: Record<string, string> = filters.userId ? { userId: filters.userId } : {};
      const rows = db.prepare(
        `SELECT * FROM transactions
         ${where}
         ORDER BY authorized_at DESC, id DESC`,
      ).all(values);
      return rows.map(toTransaction);
    },

    /** Clearing is when the final amount is known, so it can replace the authorized amount. */
    markCleared(id: string, clearedAt: string, amountCents: number): void {
      db.prepare(
        `UPDATE transactions
         SET status = 'cleared', cleared_at = :clearedAt, amount_cents = :amountCents
         WHERE id = :id`,
      ).run({ id, clearedAt, amountCents });
    },

    /** The expense row is left alone: an expense is known to be reversed through its transaction. */
    markReversed(id: string, reversedAt: string): void {
      db.prepare(
        `UPDATE transactions
         SET status = 'reversed', reversed_at = :reversedAt
         WHERE id = :id`,
      ).run({ id, reversedAt });
    },
  };
}

export type TransactionRepository = ReturnType<typeof createTransactionRepository>;
