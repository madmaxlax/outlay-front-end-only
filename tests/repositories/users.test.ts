// The users repository: storing people and finding them by id or by card.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createTeamRepository } from '../../lib/repositories/teams.ts';
import { createUserRepository } from '../../lib/repositories/users.ts';
import type { User } from '../../lib/domain/types.ts';
import { createTestDatabase } from '../helpers.ts';

const manager: User = {
  id: 'usr_ines_marlow', name: 'Ines Marlow', email: 'ines.marlow@northwind.example',
  role: 'manager', teamId: 'team_sales', cardLast4: null,
};
const employee: User = {
  id: 'usr_tobias_reed', name: 'Tobias Reed', email: 'tobias.reed@northwind.example',
  role: 'employee', teamId: 'team_sales', cardLast4: '4821',
};

// Feature: set-up
describe('users repository', () => {
  it('stores people, finds them by id or by card, and lists them team by team with the manager first', () => {
    const db = createTestDatabase();
    const teams = createTeamRepository(db);
    teams.insert({ id: 'team_sales', name: 'Sales', monthlyBudgetCents: 1_200_000 });
    teams.insert({ id: 'team_ops', name: 'Operations', monthlyBudgetCents: 800_000 });
    const users = createUserRepository(db);
    users.insert(employee);
    users.insert({ ...employee, id: 'usr_abel_quist', name: 'Abel Quist', email: 'abel.quist@northwind.example', cardLast4: '7730' });
    users.insert(manager);
    users.insert({ ...employee, id: 'usr_cora_lind', name: 'Cora Lind', email: 'cora.lind@northwind.example', teamId: 'team_ops', cardLast4: '1904' });

    assert.deepEqual(users.findById('usr_ines_marlow'), manager, 'a manager, who has no card, is read back as stored');
    assert.deepEqual(users.findById('usr_tobias_reed'), employee, 'an employee is read back as stored');
    assert.equal(users.findById('usr_nobody'), null, 'an id nobody has gives null');

    assert.deepEqual(users.findByCardLast4('4821'), employee, 'the cardholder is found by the last four digits');
    assert.equal(users.findByCardLast4('0000'), null, 'a card nobody holds gives null');

    assert.deepEqual(
      users.list().map((user) => user.id),
      ['usr_cora_lind', 'usr_ines_marlow', 'usr_abel_quist', 'usr_tobias_reed'],
      'team by team, the manager first and then the others by name',
    );
  });
});
