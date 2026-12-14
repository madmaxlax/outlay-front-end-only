// The migration runner: it builds the schema once, and only once.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openDatabase } from '../node-database.ts';
import type { Database } from '../../lib/db/connection.ts';
import { migrate } from '../../lib/db/migrate.ts';
import { createTeamRepository } from '../../lib/repositories/teams.ts';

/** The app's tables, read from SQLite's own list of what the database contains. */
function tableNames(db: Database): string[] {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name != 'schema_migrations' ORDER BY name")
    .all()
    .map((row) => String(row.name));
}

// Feature: set-up
describe('migrate', () => {
  it('gives a fresh database the five tables, then applies nothing the second time and loses no data', () => {
    const db = openDatabase();
    assert.deepEqual(tableNames(db), []);

    const applied = migrate(db);

    assert.ok(applied.includes('001_init.sql'));
    assert.deepEqual(tableNames(db), ['expenses', 'teams', 'transactions', 'users', 'webhook_events']);

    const teams = createTeamRepository(db);
    const sales = { id: 'team_sales', name: 'Sales', monthlyBudgetCents: 1_200_000 };
    teams.insert(sales);

    assert.deepEqual(migrate(db), [], 'a second run finds nothing left to apply');
    assert.deepEqual(teams.list(), [sales], 'and the rows already stored are still there');
  });
});
