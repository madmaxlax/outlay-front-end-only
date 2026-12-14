// The approval service: who may approve or reject an expense, and when.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApprovalService } from '../../lib/services/approval-service.ts';
import { createTestCompany, fixedClock } from '../helpers.ts';

const NOW = '2027-03-03T12:00:00.000Z';
const INES = 'usr_ines_marlow'; // manages Sales
const TOBIAS = 'usr_tobias_reed'; // Sales
const PETRA = 'usr_petra_voss'; // manages Operations
const CORA = 'usr_cora_lind'; // Operations
/** What an expense carries by the time it reaches the manager. A decision must leave these alone. */
const SENT = { category: 'meals' as const, memo: 'Coffee with a client', submittedAt: '2027-03-02T10:00:00.000Z' };

function setUp() {
  const { users, transactions, expenses, spend } = createTestCompany();
  const service = createApprovalService({ expenses, users, clock: fixedClock(NOW) });
  return { service, transactions, expenses, spend };
}

// Feature: manager approve and reject
describe('approval service', () => {
  it('lets the team\'s manager approve a submitted expense', () => {
    const { service, spend } = setUp();
    spend('coffee', TOBIAS, 'submitted', SENT);

    const approved = service.approve('exp_coffee', { managerId: INES });

    assert.partialDeepStrictEqual(approved, {
      id: 'exp_coffee', status: 'approved', decidedBy: INES, decidedAt: NOW, decisionReason: null, ...SENT,
    });
    assert.equal(approved.transaction.id, 'txn_coffee');
  });

  it('refuses a decision from anyone but the manager of the employee\'s team, and one on an expense that does not exist', () => {
    const { service, expenses, spend } = setUp();
    spend('coffee', TOBIAS, 'submitted', SENT);
    const notTheirs = { status: 403, code: 'not_team_manager' };

    assert.throws(() => service.approve('exp_coffee', { managerId: PETRA }), notTheirs, 'another team\'s manager approving');
    assert.throws(() => service.reject('exp_coffee', { managerId: PETRA, reason: 'Not ours' }), notTheirs, 'another team\'s manager rejecting');
    assert.throws(() => service.approve('exp_coffee', { managerId: TOBIAS }), notTheirs, 'an employee of the same team');
    assert.throws(() => service.approve('exp_coffee', { managerId: CORA }), notTheirs, 'an employee of another team');
    assert.throws(() => service.approve('exp_coffee', {}), { status: 422, code: 'missing_manager' });
    assert.throws(() => service.approve('exp_coffee', { managerId: 'usr_nobody' }), { status: 422, code: 'unknown_manager' });
    assert.equal(expenses.findById('exp_coffee')?.status, 'submitted');

    assert.throws(() => service.approve('exp_missing', { managerId: INES }), { status: 404, code: 'not_found' });
  });

  it('needs a reason to reject, and stores it', () => {
    const { service, spend } = setUp();
    spend('coffee', TOBIAS, 'submitted', SENT);
    const refused = { status: 422, code: 'missing_reason' };

    assert.throws(() => service.reject('exp_coffee', { managerId: INES }), refused, 'no reason');
    assert.throws(() => service.reject('exp_coffee', { managerId: INES, reason: '   ' }), refused, 'a blank reason');
    assert.throws(() => service.reject('exp_coffee', { managerId: INES, reason: 'x'.repeat(501) }), refused, 'a reason over 500 characters');

    const rejected = service.reject('exp_coffee', { managerId: INES, reason: '  Which client was this?  ' });
    assert.partialDeepStrictEqual(rejected, {
      status: 'rejected', decidedBy: INES, decidedAt: NOW, decisionReason: 'Which client was this?', ...SENT,
    });
  });

  it('decides only a submitted expense, so an approved one is final', () => {
    const { service, spend } = setUp();
    spend('new', TOBIAS, 'needs_details');
    spend('sent_back', TOBIAS, 'rejected', SENT);
    spend('coffee', TOBIAS, 'submitted', SENT);
    const refused = { status: 409, code: 'invalid_status_change' };

    assert.throws(() => service.approve('exp_new', { managerId: INES }), refused, 'approving before it is submitted');
    assert.throws(() => service.reject('exp_new', { managerId: INES, reason: 'Too early' }), refused, 'rejecting before it is submitted');
    assert.throws(() => service.approve('exp_sent_back', { managerId: INES }), refused, 'approving a rejected expense');

    service.approve('exp_coffee', { managerId: INES });
    assert.throws(() => service.reject('exp_coffee', { managerId: INES, reason: 'Changed my mind' }), refused, 'rejecting an approved expense');
    assert.throws(() => service.approve('exp_coffee', { managerId: INES }), refused, 'approving twice');
  });
});

// Feature: reversed transactions
describe('approval service: reversed transactions', () => {
  it('does not approve an expense whose transaction is reversed, but can reject it', () => {
    const { service, transactions, spend } = setUp();
    spend('refunded', CORA, 'submitted', SENT);
    transactions.markReversed('txn_refunded', '2027-03-03T08:00:00.000Z');

    assert.throws(() => service.approve('exp_refunded', { managerId: PETRA }), { status: 409, code: 'transaction_reversed' });

    const rejected = service.reject('exp_refunded', { managerId: PETRA, reason: 'The charge was reversed' });
    assert.equal(rejected.status, 'rejected');
    assert.equal(rejected.transaction.status, 'reversed');
  });
});
