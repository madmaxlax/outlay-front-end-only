// The teams repository: storing teams and reading them back.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createTeamRepository } from '../../lib/repositories/teams.ts';
import { createTestDatabase } from '../helpers.ts';

// Feature: set-up
describe('teams repository', () => {
  it('stores teams, finds one by id, and lists them by name', () => {
    const teams = createTeamRepository(createTestDatabase());
    const sales = { id: 'team_sales', name: 'Sales', monthlyBudgetCents: 1_200_000 };
    teams.insert(sales);
    teams.insert({ id: 'team_ops', name: 'Operations', monthlyBudgetCents: 800_000 });

    assert.deepEqual(teams.findById('team_sales'), sales, 'a team is read back exactly as it was stored');
    assert.equal(teams.findById('team_missing'), null, 'an id no team has gives null');
    assert.deepEqual(teams.list().map((team) => team.name), ['Operations', 'Sales']);
  });
});
