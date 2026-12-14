// Gets a database ready to use: brings the schema up to date and fills it
// with the seed data if nobody is in it yet.

import { now } from '../config.ts';
import { createUserRepository } from '../repositories/users.ts';
import type { Database } from './connection.ts';
import { migrate } from './migrate.ts';
import { seed } from './seed.ts';

/** Migrates `db` and seeds it when empty. Returns whether it had to seed. */
export function prepareDatabase(db: Database, today: Date = now()): boolean {
  migrate(db);
  const seeded = createUserRepository(db).list().length === 0;
  if (seeded) seed(db, today);
  return seeded;
}
