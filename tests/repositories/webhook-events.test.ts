// The webhook events repository: the log of every card event received.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createWebhookEventRepository } from '../../lib/repositories/webhook-events.ts';
import type { WebhookEvent } from '../../lib/domain/types.ts';
import { createTestDatabase } from '../helpers.ts';

const first: WebhookEvent = {
  id: 'evt_001', type: 'transaction.authorized', receivedAt: '2027-03-03T12:00:00.000Z',
  payload: '{"id":"evt_001"}', outcome: 'accepted',
};
const second: WebhookEvent = {
  id: 'evt_002', type: 'transaction.cleared', receivedAt: '2027-03-03T12:05:00.000Z',
  payload: '{"id":"evt_002"}', outcome: 'rejected_unknown_transaction',
};

// Feature: webhook
describe('webhook events repository', () => {
  it('records each event once, reads it back, lists events newest first and says when the last one arrived', () => {
    const webhookEvents = createWebhookEventRepository(createTestDatabase());
    assert.equal(webhookEvents.lastReceivedAt(), null, 'no last event until one arrives');

    // Stored later one first, to show the order comes from the time received.
    webhookEvents.insert(second);
    webhookEvents.insert(first);

    assert.deepEqual(webhookEvents.findById('evt_001'), first, 'an event is read back exactly as it was stored');
    assert.equal(webhookEvents.findById('evt_missing'), null);
    assert.deepEqual(webhookEvents.list(), [second, first]);
    assert.equal(webhookEvents.lastReceivedAt(), '2027-03-03T12:05:00.000Z');

    assert.throws(() => webhookEvents.insert({ ...second, id: 'evt_001' }), 'an id already recorded is refused');
    assert.deepEqual(webhookEvents.list(), [second, first], 'the refused event left nothing behind');
  });
});
