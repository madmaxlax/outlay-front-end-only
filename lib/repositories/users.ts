// Reads and writes the users table: the people at the customer. Each one
// belongs to a team, and employees carry a card known by its last four digits.
// All SQL about users lives here.

import type { Database } from '../db/connection.ts';
import type { Role, User } from '../domain/types.ts';

function toUser(row: Record<string, unknown>): User {
  return {
    id: row.id as string,
    name: row.name as string,
    email: row.email as string,
    role: row.role as Role,
    teamId: row.team_id as string,
    cardLast4: row.card_last4 as string | null,
  };
}

export function createUserRepository(db: Database) {
  return {
    insert(user: User): void {
      db.prepare(
        `INSERT INTO users (id, name, email, role, team_id, card_last4)
         VALUES (:id, :name, :email, :role, :teamId, :cardLast4)`,
      ).run({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        teamId: user.teamId,
        cardLast4: user.cardLast4,
      });
    },

    /** Grouped by team, each team's manager first, then its people by name. */
    list(): User[] {
      const rows = db.prepare(
        `SELECT * FROM users
         ORDER BY team_id, CASE role WHEN 'manager' THEN 0 ELSE 1 END, name`,
      ).all();
      return rows.map(toUser);
    },

    findById(id: string): User | null {
      const row = db.prepare('SELECT * FROM users WHERE id = :id').get({ id });
      return row ? toUser(row) : null;
    },

    /** How a card event finds its cardholder. */
    findByCardLast4(last4: string): User | null {
      const row = db.prepare('SELECT * FROM users WHERE card_last4 = :last4').get({ last4 });
      return row ? toUser(row) : null;
    },
  };
}

export type UserRepository = ReturnType<typeof createUserRepository>;
