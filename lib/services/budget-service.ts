// The four figures on the manager's budget panel, for one team and one UTC
// month: budget, spent, pending and remaining.
// Known limit 2: a team has a single monthly budget figure, with no history and no
// per-category split, so every month is measured against the same number.

import type { Clock } from '../config.ts';
import type { TeamBudget } from '../domain/types.ts';
import { invalid, notFound } from '../errors.ts';
import type { ExpenseRepository } from '../repositories/expenses.ts';
import type { TeamRepository } from '../repositories/teams.ts';

/** YYYY-MM with a month from 01 to 12. */
const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function createBudgetService(deps: { teams: TeamRepository; expenses: ExpenseRepository; clock: Clock }) {
  const { teams, expenses, clock } = deps;

  return {
    /** `month` is YYYY-MM. With null it is the month the clock is in. */
    getBudget(teamId: string, month: string | null): TeamBudget {
      const team = teams.findById(teamId);
      if (!team) throw notFound('Team');

      const chosenMonth = month ?? clock().toISOString().slice(0, 7);
      const parts = MONTH_PATTERN.exec(chosenMonth);
      if (!parts) throw invalid('invalid_month', `month must look like 2027-03. Got "${chosenMonth}".`);

      // The month runs from its first instant up to, not including, the first instant of the next one.
      const year = Number(parts[1]);
      const monthIndex = Number(parts[2]) - 1;
      const fromIso = new Date(Date.UTC(year, monthIndex, 1)).toISOString();
      const toIso = new Date(Date.UTC(year, monthIndex + 1, 1)).toISOString();

      // A transaction belongs to the month it was authorized in. Reversed ones are left out of both sums.
      const totals = expenses.totalsForTeam(teamId, fromIso, toIso);

      return {
        teamId: team.id,
        month: chosenMonth,
        budgetCents: team.monthlyBudgetCents,
        spentCents: totals.approvedCents,
        pendingCents: totals.pendingCents,
        // Remaining is budget minus spent minus pending, so it goes negative when a team is over.
        remainingCents: team.monthlyBudgetCents - totals.approvedCents - totals.pendingCents,
      };
    },
  };
}

export type BudgetService = ReturnType<typeof createBudgetService>;
