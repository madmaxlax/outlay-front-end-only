// The database type and the one helper every layer shares. The repositories
// are written against node:sqlite's DatabaseSync. In the browser an adapter
// over sql.js (lib/db/browser-database.ts) offers the same calls. In the tests
// node:sqlite itself is used (tests/node-database.ts).

import type { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

/**
 * Runs `work` inside one SQL transaction: either every write lands or none does.
 */
export function inTransaction<T>(db: Database, work: () => T): T {
  // SQLite cannot start a transaction inside another. Work that is called
  // from inside one joins it, and lands or fails with the rest.
  if (db.isTransaction) return work();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
