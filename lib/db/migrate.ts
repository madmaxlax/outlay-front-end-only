// Brings a database up to the current schema by running each migration once,
// in order. Applied migrations are remembered in schema_migrations, so
// running this again does nothing.

import { inTransaction } from './connection.ts';
import type { Database } from './connection.ts';
import { MIGRATIONS } from './migrations.ts';
import type { Migration } from './migrations.ts';

export function migrate(db: Database, migrations: Migration[] = MIGRATIONS): string[] {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
  const applied = new Set(
    db.prepare('SELECT name FROM schema_migrations').all().map((row) => String(row.name)),
  );
  const pending = migrations.filter((migration) => !applied.has(migration.name));

  for (const migration of pending) {
    inTransaction(db, () => {
      db.exec(migration.sql);
      db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(migration.name);
    });
  }
  return pending.map((migration) => migration.name);
}
