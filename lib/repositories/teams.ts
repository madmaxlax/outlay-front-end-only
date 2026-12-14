// Reads and writes the teams table. A team is a name and one monthly budget
// number. All SQL about teams lives here.

import type { Database } from '../db/connection.ts';
import type { Team } from '../domain/types.ts';

function toTeam(row: Record<string, unknown>): Team {
  return {
    id: row.id as string,
    name: row.name as string,
    monthlyBudgetCents: row.monthly_budget_cents as number,
  };
}

export function createTeamRepository(db: Database) {
  return {
    insert(team: Team): void {
      db.prepare(
        `INSERT INTO teams (id, name, monthly_budget_cents)
         VALUES (:id, :name, :monthlyBudgetCents)`,
      ).run({
        id: team.id,
        name: team.name,
        monthlyBudgetCents: team.monthlyBudgetCents,
      });
    },

    list(): Team[] {
      const rows = db.prepare('SELECT * FROM teams ORDER BY name').all();
      return rows.map(toTeam);
    },

    findById(id: string): Team | null {
      const row = db.prepare('SELECT * FROM teams WHERE id = :id').get({ id });
      return row ? toTeam(row) : null;
    },
  };
}

export type TeamRepository = ReturnType<typeof createTeamRepository>;
