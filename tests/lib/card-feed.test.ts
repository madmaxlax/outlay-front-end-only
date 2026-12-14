// The in-browser card feed: it builds events in the contract shape, and a
// signed event it builds is accepted by the card-event service.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildEvents, stamp } from '../../lib/card-feed.ts';
import { parseAmount } from '../../lib/domain/money.ts';
import { createExpenseRepository } from '../../lib/repositories/expenses.ts';
import { createTransactionRepository } from '../../lib/repositories/transactions.ts';
import { createUserRepository } from '../../lib/repositories/users.ts';
import { createWebhookEventRepository } from '../../lib/repositories/webhook-events.ts';
import { createCardEventService } from '../../lib/services/card-event-service.ts';
import { sign } from '../../lib/signature.ts';
import { inTransaction } from '../../lib/db/connection.ts';
import { createTestCompany, fixedClock } from '../helpers.ts';

describe('card feed', () => {
  it('builds one authorized purchase on the given card, with an amount in cents and a merchant', () => {
    const [event] = buildEvents('mixed', 1, ['4821'], () => 0.5);
    assert.equal(event.type, 'transaction.authorized');
    assert.equal(event.data.cardLast4, '4821');
    assert.equal(event.data.currency, 'USD');
    assert.ok((parseAmount(event.data.amount) ?? 0) > 0);
    assert.match(event.id, /^evt_[0-9a-f]{16}$/);
    assert.equal(stamp(event, fixedClock()).occurredAt, '2027-03-03T12:00:00.000Z');
  });

  it('a signed event becomes an expense that needs details for the cardholder', () => {
    const { db } = createTestCompany();
    const clock = fixedClock();
    const service = createCardEventService({
      users: createUserRepository(db),
      transactions: createTransactionRepository(db),
      expenses: createExpenseRepository(db),
      webhookEvents: createWebhookEventRepository(db),
      atomic: (work) => inTransaction(db, work),
      clock,
      secret: 'test-secret',
    });
    const event = stamp(buildEvents('mixed', 1, ['4821'], Math.random)[0], clock);
    const raw = JSON.stringify(event);

    const result = service.receive(raw, sign(raw, 'test-secret'));

    assert.equal(result.body.status, 'accepted');
    const expense = createExpenseRepository(db).findByTransactionId(event.data.transactionId);
    assert.equal(expense?.userId, 'usr_tobias_reed');
    assert.equal(expense?.status, 'needs_details');
  });
});
