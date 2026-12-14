// Opens an in-memory SQLite database with node:sqlite, for the tests only.
// The app itself runs SQLite in the browser through sql.js.

import { DatabaseSync } from 'node:sqlite';
import type { Database } from '../lib/db/connection.ts';

export function openDatabase(): Database {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}
