// Reads and writes the webhook_events table: a log of every card event
// received, with what the app did about it. The event's own id is the
// primary key, which is how a repeated event is recognised.
// All SQL about webhook events lives here.

import type { Database } from '../db/connection.ts';
import type { WebhookEvent, WebhookOutcome } from '../domain/types.ts';

function toWebhookEvent(row: Record<string, unknown>): WebhookEvent {
  return {
    id: row.id as string,
    type: row.type as string,
    receivedAt: row.received_at as string,
    payload: row.payload as string,
    outcome: row.outcome as WebhookOutcome,
  };
}

export function createWebhookEventRepository(db: Database) {
  return {
    /** Throws if an event with this id is already recorded. */
    insert(event: WebhookEvent): void {
      db.prepare(
        `INSERT INTO webhook_events (id, type, received_at, payload, outcome)
         VALUES (:id, :type, :receivedAt, :payload, :outcome)`,
      ).run({
        id: event.id,
        type: event.type,
        receivedAt: event.receivedAt,
        payload: event.payload,
        outcome: event.outcome,
      });
    },

    findById(id: string): WebhookEvent | null {
      const row = db.prepare('SELECT * FROM webhook_events WHERE id = :id').get({ id });
      return row ? toWebhookEvent(row) : null;
    },

    /** Newest first. rowid is SQLite's insertion counter: it orders events received in the same millisecond. */
    list(): WebhookEvent[] {
      const rows = db.prepare(
        'SELECT * FROM webhook_events ORDER BY received_at DESC, rowid DESC',
      ).all();
      return rows.map(toWebhookEvent);
    },

    /** When the card feed was last heard from, or null if it never has been. */
    lastReceivedAt(): string | null {
      const row = db.prepare('SELECT MAX(received_at) AS last_received_at FROM webhook_events').get();
      return (row?.last_received_at as string | null | undefined) ?? null;
    },
  };
}

export type WebhookEventRepository = ReturnType<typeof createWebhookEventRepository>;
