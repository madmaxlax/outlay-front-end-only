// The card-event service: a card is swiped and the feed tells Outlay. These
// tests send signed events to the real repositories over an in-memory database.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inTransaction } from '../../lib/db/connection.ts';
import { AppError } from '../../lib/errors.ts';
import { sign } from '../../lib/signature.ts';
import { createWebhookEventRepository } from '../../lib/repositories/webhook-events.ts';
import { createCardEventService } from '../../lib/services/card-event-service.ts';
import { createTestCompany, fixedClock } from '../helpers.ts';

const SECRET = 'test-secret';
const RECEIVED_AT = '2027-03-03T12:00:00.000Z';
// Tobias Reed holds the card ending 4821.
const purchase = {
  transactionId: 'txn_001', cardLast4: '4821', merchant: 'HARBOR ST COFFEE #4', amount: '12.50', currency: 'USD',
};
/** The transaction that `purchase` becomes when it is sent at the default time. */
const stored = {
  id: 'txn_001', userId: 'usr_tobias_reed', merchant: 'HARBOR ST COFFEE #4', amountCents: 1250,
  currency: 'USD', status: 'authorized', authorizedAt: '2027-03-03T14:02:11.000Z',
  clearedAt: null, reversedAt: null,
};

function setUp() {
  const { db, users, transactions, expenses } = createTestCompany();
  const webhookEvents = createWebhookEventRepository(db);
  const service = createCardEventService({
    users, transactions, expenses, webhookEvents,
    atomic: (work) => inTransaction(db, work), clock: fixedClock(RECEIVED_AT), secret: SECRET,
  });
  const rowCounts = () => [transactions.list().length, expenses.list().length, webhookEvents.list().length];
  return { service, transactions, expenses, webhookEvents, rowCounts };
}

/** An event body as the card feed would send it, with the signature that goes in the header. */
function signedEvent(id: string, type: string, data: Record<string, unknown>, occurredAt = '2027-03-03T14:02:11Z') {
  const body = JSON.stringify({ id, type, occurredAt, data });
  return { body, signature: sign(body, SECRET) };
}

function send(
  service: ReturnType<typeof setUp>['service'], id: string, type: string, data: Record<string, unknown>, occurredAt?: string,
) {
  const { body, signature } = signedEvent(id, type, data, occurredAt);
  return service.receive(body, signature);
}

/** Matches an AppError by status and code and, when given, by what its message says. */
function failsWith(status: number, code: string, message: RegExp = /./) {
  return (err: unknown) =>
    err instanceof AppError && err.status === status && err.code === code && message.test(err.message);
}

// Feature: webhook
describe('card event service', () => {
  it('creates the transaction and a needs_details expense for the cardholder, answers 202 accepted and records the event', () => {
    const { service, transactions, expenses, webhookEvents } = setUp();
    const { body, signature } = signedEvent('evt_001', 'transaction.authorized', purchase);

    const result = service.receive(body, signature);

    assert.deepEqual(result, { status: 202, body: { status: 'accepted', eventId: 'evt_001' } });
    assert.deepEqual(transactions.findById('txn_001'), stored);
    const expense = expenses.findByTransactionId('txn_001');
    assert.match(expense?.id ?? '', /^exp_[0-9a-f]{12}$/);
    assert.equal(expense?.userId, 'usr_tobias_reed');
    assert.equal(expense?.status, 'needs_details');
    assert.equal(expense?.category, null, 'the feed sends no category');
    assert.equal(expense?.memo, null);
    assert.deepEqual(
      webhookEvents.list(),
      [{ id: 'evt_001', type: 'transaction.authorized', receivedAt: RECEIVED_AT, payload: body, outcome: 'accepted' }],
      'the event is recorded once, with its raw payload',
    );
  });

  it('refuses a missing or wrong signature with 401 and records it under a made-up id', () => {
    for (const badSignature of [undefined, sign('another body', SECRET)]) {
      const { service, transactions, webhookEvents } = setUp();
      const { body } = signedEvent('evt_001', 'transaction.authorized', purchase);

      assert.throws(() => service.receive(body, badSignature), failsWith(401, 'invalid_signature'));

      assert.equal(transactions.list().length, 0);
      const [recorded, ...others] = webhookEvents.list();
      assert.equal(others.length, 0);
      assert.match(recorded.id, /^unverified_/);
      assert.equal(recorded.type, 'unknown');
      assert.equal(recorded.outcome, 'rejected_signature');
      assert.equal(webhookEvents.findById('evt_001'), null, 'an unsigned id is never trusted');
    }
  });

  it('refuses a body that is not JSON, a bad amount and a currency other than USD with 422 invalid_event, and records each one', () => {
    const { service, transactions, webhookEvents } = setUp();
    const notJson = 'card swiped';

    assert.throws(() => service.receive(notJson, sign(notJson, SECRET)), failsWith(422, 'invalid_event'));
    const [recorded] = webhookEvents.list();
    assert.match(recorded.id, /^invalid_/, 'a body with no readable id is recorded under a made-up one');
    assert.equal(recorded.outcome, 'rejected_invalid');

    assert.throws(
      () => send(service, 'evt_001', 'transaction.authorized', { ...purchase, amount: '12.505' }),
      failsWith(422, 'invalid_event', /data\.amount/),
      'the message names the bad amount',
    );
    assert.throws(
      () => send(service, 'evt_002', 'transaction.authorized', { ...purchase, currency: 'EUR' }),
      failsWith(422, 'invalid_event', /data\.currency/),
      'the message names the bad currency',
    );
    assert.equal(webhookEvents.findById('evt_001')?.outcome, 'rejected_invalid');
    assert.equal(webhookEvents.findById('evt_002')?.outcome, 'rejected_invalid');
    assert.equal(transactions.list().length, 0);
  });

  it('refuses a card nobody holds and a transaction it has never seen with a 422, and records why', () => {
    const { service, transactions, webhookEvents } = setUp();

    assert.throws(
      () => send(service, 'evt_001', 'transaction.authorized', { ...purchase, cardLast4: '9999' }),
      failsWith(422, 'unknown_card'),
    );
    assert.equal(webhookEvents.findById('evt_001')?.outcome, 'rejected_unknown_card');

    assert.throws(
      () => send(service, 'evt_002', 'transaction.cleared', { transactionId: 'txn_missing' }),
      failsWith(422, 'unknown_transaction'),
    );
    assert.equal(webhookEvents.findById('evt_002')?.outcome, 'rejected_unknown_transaction');
    assert.equal(transactions.list().length, 0);
  });

  it('marks a transaction cleared, with the corrected amount when one is given and the old amount when not', () => {
    const { service, transactions, webhookEvents } = setUp();
    send(service, 'evt_001', 'transaction.authorized', purchase);
    send(service, 'evt_002', 'transaction.authorized', { ...purchase, transactionId: 'txn_002' });

    const result = send(service, 'evt_003', 'transaction.cleared', { transactionId: 'txn_001', amount: '14.75' }, '2027-03-04T02:00:00Z');
    send(service, 'evt_004', 'transaction.cleared', { transactionId: 'txn_002' }, '2027-03-04T02:00:00Z');

    assert.deepEqual(result, { status: 202, body: { status: 'accepted', eventId: 'evt_003' } });
    assert.deepEqual(
      transactions.findById('txn_001'),
      { ...stored, status: 'cleared', clearedAt: '2027-03-04T02:00:00.000Z', amountCents: 1475 },
      'only the status, the cleared time and the amount change',
    );
    assert.deepEqual(
      transactions.findById('txn_002'),
      { ...stored, id: 'txn_002', status: 'cleared', clearedAt: '2027-03-04T02:00:00.000Z' },
      'a clear with no amount keeps the amount that was authorized',
    );
    assert.equal(webhookEvents.findById('evt_003')?.outcome, 'accepted');
  });

  it('ignores a second authorized event, under a new event id, for a transaction it already has', () => {
    const { service, rowCounts, webhookEvents } = setUp();
    send(service, 'evt_001', 'transaction.authorized', purchase);

    const result = send(service, 'evt_002', 'transaction.authorized', { ...purchase, amount: '99.00' });

    assert.deepEqual(result, { status: 202, body: { status: 'ignored', eventId: 'evt_002' } });
    assert.deepEqual(rowCounts(), [1, 1, 2], 'one transaction, one expense, both events recorded');
    assert.equal(webhookEvents.findById('evt_002')?.outcome, 'ignored');
  });
});

// Feature: duplicate events
describe('card event service: duplicate events', () => {
  it('answers 200 duplicate to an event id it has already seen and changes nothing', () => {
    const { service, rowCounts } = setUp();
    send(service, 'evt_001', 'transaction.authorized', purchase);
    const before = rowCounts();

    const result = send(service, 'evt_001', 'transaction.authorized', purchase);

    assert.deepEqual(result, { status: 200, body: { status: 'duplicate', eventId: 'evt_001' } });
    assert.deepEqual(rowCounts(), before);
  });
});

// Feature: reversed transactions
describe('card event service: reversed transactions', () => {
  it('marks a transaction reversed, leaves its expense row as it was, and ignores a clear that arrives afterwards', () => {
    const { service, transactions, expenses, webhookEvents } = setUp();
    send(service, 'evt_001', 'transaction.authorized', purchase);
    const { transaction: _before, ...expenseBefore } = expenses.findByTransactionId('txn_001')!;
    const reversed = { ...stored, status: 'reversed', reversedAt: '2027-03-04T08:30:00.000Z' };

    const reversal = send(service, 'evt_002', 'transaction.reversed', { transactionId: 'txn_001' }, '2027-03-04T08:30:00Z');

    assert.deepEqual(reversal, { status: 202, body: { status: 'accepted', eventId: 'evt_002' } });
    assert.deepEqual(transactions.findById('txn_001'), reversed, 'only the status and the reversed time change');
    const { transaction: _after, ...expenseAfter } = expenses.findByTransactionId('txn_001')!;
    assert.deepEqual(expenseAfter, expenseBefore, 'the reversal is read from the transaction, not written to the expense');
    assert.equal(webhookEvents.findById('evt_002')?.outcome, 'accepted');

    const lateClear = send(service, 'evt_003', 'transaction.cleared', { transactionId: 'txn_001', amount: '14.75' });

    assert.deepEqual(lateClear, { status: 202, body: { status: 'ignored', eventId: 'evt_003' } });
    assert.deepEqual(transactions.findById('txn_001'), reversed, 'it stays reversed, at the amount it had');
    assert.equal(webhookEvents.findById('evt_003')?.outcome, 'ignored');
  });
});
