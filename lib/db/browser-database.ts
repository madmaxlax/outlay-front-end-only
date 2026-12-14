// SQLite in the browser. sql.js is SQLite compiled to WebAssembly. This file
// wraps it in the few DatabaseSync calls the repositories make (prepare with
// get, all and run, exec, isTransaction), so the SQL runs unchanged. The
// database lives in memory only: a page reload starts from the seed data.

import initSqlJs from 'sql.js';
import type { BindParams, Database as SqlJsDatabase, SqlValue } from 'sql.js';
import type { Database } from './connection.ts';

type Params = Record<string, SqlValue> | SqlValue;

/** node:sqlite takes named values without the colon. sql.js wants it, so it is added here. */
function toBindParams(args: Params[]): BindParams | undefined {
  if (args.length === 0) return undefined;
  const [first] = args;
  if (args.length === 1 && first !== null && typeof first === 'object' && !(first instanceof Uint8Array)) {
    const named: Record<string, SqlValue> = {};
    for (const [key, value] of Object.entries(first)) named[`:${key}`] = value ?? null;
    return named;
  }
  return args as SqlValue[];
}

function adapt(raw: SqlJsDatabase): Database {
  let depth = 0;

  function rows(sql: string, args: Params[]): Record<string, SqlValue>[] {
    const statement = raw.prepare(sql);
    try {
      const params = toBindParams(args);
      if (params) statement.bind(params);
      const result: Record<string, SqlValue>[] = [];
      while (statement.step()) result.push(statement.getAsObject());
      return result;
    } finally {
      statement.free();
    }
  }

  const db = {
    get isTransaction() {
      return depth > 0;
    },
    exec(sql: string) {
      raw.exec(sql);
      // inTransaction() is the only caller that opens and closes transactions.
      const verb = sql.trim().split(/\s+/)[0].toUpperCase();
      if (verb === 'BEGIN') depth++;
      if (verb === 'COMMIT' || verb === 'ROLLBACK') depth = Math.max(0, depth - 1);
    },
    prepare(sql: string) {
      return {
        all: (...args: Params[]) => rows(sql, args),
        get: (...args: Params[]) => rows(sql, args)[0],
        run: (...args: Params[]) => {
          rows(sql, args);
          return { changes: raw.getRowsModified(), lastInsertRowid: 0 };
        },
      };
    },
  };
  return db as unknown as Database;
}

/** Loads the WebAssembly file from the site's root and opens an empty in-memory database. */
export async function openBrowserDatabase(): Promise<Database> {
  const SQL = await initSqlJs({ locateFile: (file) => `/${file}` });
  const db = adapt(new SQL.Database());
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}
