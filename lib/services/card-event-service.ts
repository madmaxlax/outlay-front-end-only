// The card-event service: what happens when a card is swiped. The card feed
// posts an event to the webhook, and receive() checks it, records it in
// webhook_events and updates the transaction and its expense. Every event
// leaves exactly one row in webhook_events, except a repeat of one already seen.

import type { Clock } from '../config.ts';
import { parseAmount } from '../domain/money.ts';
import type { WebhookOutcome } from '../domain/types.ts';
import { invalid, unauthorized } from '../errors.ts';
import { verify } from '../signature.ts';
import type { ExpenseRepository } from '../repositories/expenses.ts';
import type { TransactionRepository } from '../repositories/transactions.ts';
import type { UserRepository } from '../repositories/users.ts';
import type { WebhookEventRepository } from '../repositories/webhook-events.ts';

interface EventBase { id: string; occurredAt: string; transactionId: string }
interface AuthorizedEvent extends EventBase {
  type: 'transaction.authorized'; cardLast4: string; merchant: string; amountCents: number;
}
interface ClearedEvent extends EventBase { type: 'transaction.cleared'; amountCents: number | null }
interface ReversedEvent extends EventBase { type: 'transaction.reversed' }
type CardEvent = AuthorizedEvent | ClearedEvent | ReversedEvent;

export interface CardEventResult {
  status: 202 | 200;
  body: { status: 'accepted' | 'ignored' | 'duplicate'; eventId: string };
}

export function createCardEventService({ users, transactions, expenses, webhookEvents, atomic, clock, secret }: {
  users: UserRepository;
  transactions: TransactionRepository;
  expenses: ExpenseRepository;
  webhookEvents: WebhookEventRepository;
  /** Runs several writes as one: all of them land or none does. */
  atomic: <T>(work: () => T) => T;
  clock: Clock;
  secret: string;
}) {
  function receive(rawBody: string, signatureHeader: string | undefined): CardEventResult {
    // 1. Only the card feed knows the secret. An unsigned id cannot be trusted, so the row gets a made-up one.
    if (!verify(rawBody, signatureHeader, secret)) {
      record(`unverified_${crypto.randomUUID()}`, 'unknown', rawBody, 'rejected_signature');
      throw unauthorized('invalid_signature', 'The card event signature is missing or wrong.');
    }

    // 2. The body has to be a JSON object before anything in it can be read.
    const body = parseJsonObject(rawBody);
    if (!body) {
      record(`invalid_${crypto.randomUUID()}`, 'unknown', rawBody, 'rejected_invalid');
      throw invalid('invalid_event', 'The card event body is not a JSON object.');
    }

    // 3. The feed may send the same event twice. The second time changes nothing.
    if (isText(body.id) && webhookEvents.findById(body.id)) {
      return { status: 200, body: { status: 'duplicate', eventId: body.id } };
    }

    // 4. Every field the event type needs must be there and well-formed.
    const checked = validate(body);
    if ('badField' in checked) {
      const id = isText(body.id) ? body.id : `invalid_${crypto.randomUUID()}`;
      const type = typeof body.type === 'string' ? body.type : 'unknown';
      record(id, type, rawBody, 'rejected_invalid');
      throw invalid('invalid_event', `The card event field "${checked.badField}" is missing or not valid.`);
    }

    // 5 to 7. What happens next depends on the type of event.
    const event = checked.event;
    if (event.type === 'transaction.authorized') return applyAuthorized(event, rawBody);
    if (event.type === 'transaction.cleared') return applyCleared(event, rawBody);
    return applyReversed(event, rawBody);
  }

  /** A card was swiped: create the transaction and the expense its cardholder must complete. */
  function applyAuthorized(event: AuthorizedEvent, rawBody: string): CardEventResult {
    const cardholder = users.findByCardLast4(event.cardLast4);
    if (!cardholder) {
      record(event.id, event.type, rawBody, 'rejected_unknown_card');
      throw invalid('unknown_card', `No user has a card ending in ${event.cardLast4}.`);
    }
    if (transactions.findById(event.transactionId)) {
      record(event.id, event.type, rawBody, 'ignored');
      return { status: 202, body: { status: 'ignored', eventId: event.id } };
    }
    atomic(() => {
      transactions.insert({
        id: event.transactionId, userId: cardholder.id, merchant: event.merchant,
        amountCents: event.amountCents, currency: 'USD', status: 'authorized',
        authorizedAt: event.occurredAt, clearedAt: null, reversedAt: null,
      });
      // Known limit 1: the feed sends only raw merchant text (no merchant id), so the
      // merchant is stored as sent and the expense starts with no category.
      expenses.insert({
        id: `exp_${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`,
        transactionId: event.transactionId, userId: cardholder.id,
        category: null, memo: null, receiptNote: null, status: 'needs_details',
        submittedAt: null, decidedAt: null, decidedBy: null, decisionReason: null,
      });
      record(event.id, event.type, rawBody, 'accepted');
    });
    return { status: 202, body: { status: 'accepted', eventId: event.id } };
  }

  /** The purchase settled. Its final amount can differ from the authorized one (a tip, say). */
  function applyCleared(event: ClearedEvent, rawBody: string): CardEventResult {
    const transaction = transactions.findById(event.transactionId);
    if (!transaction) {
      record(event.id, event.type, rawBody, 'rejected_unknown_transaction');
      throw invalid('unknown_transaction', `No transaction has the id ${event.transactionId}.`);
    }
    if (transaction.status === 'reversed') {
      record(event.id, event.type, rawBody, 'ignored');
      return { status: 202, body: { status: 'ignored', eventId: event.id } };
    }
    atomic(() => {
      // An event without an amount keeps the amount already stored.
      transactions.markCleared(transaction.id, event.occurredAt, event.amountCents ?? transaction.amountCents);
      record(event.id, event.type, rawBody, 'accepted');
    });
    return { status: 202, body: { status: 'accepted', eventId: event.id } };
  }

  /** The purchase was undone. Only the transaction changes: its expense is read as reversed through it. */
  function applyReversed(event: ReversedEvent, rawBody: string): CardEventResult {
    const transaction = transactions.findById(event.transactionId);
    if (!transaction) {
      record(event.id, event.type, rawBody, 'rejected_unknown_transaction');
      throw invalid('unknown_transaction', `No transaction has the id ${event.transactionId}.`);
    }
    if (transaction.status === 'reversed') {
      record(event.id, event.type, rawBody, 'ignored');
      return { status: 202, body: { status: 'ignored', eventId: event.id } };
    }
    atomic(() => {
      transactions.markReversed(transaction.id, event.occurredAt);
      record(event.id, event.type, rawBody, 'accepted');
    });
    return { status: 202, body: { status: 'accepted', eventId: event.id } };
  }

  /** Writes the one webhook_events row for this event: what arrived and what the app did about it. */
  function record(id: string, type: string, rawBody: string, outcome: WebhookOutcome): void {
    webhookEvents.insert({ id, type, receivedAt: clock().toISOString(), payload: rawBody, outcome });
  }

  return { receive };
}

export type CardEventService = ReturnType<typeof createCardEventService>;

function isText(value: unknown): value is string { return typeof value === 'string' && value.trim() !== ''; }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseJsonObject(rawBody: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(rawBody);
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Step 4. Returns the event with its amount in cents and its time normalised, or the name of the first bad field. */
function validate(body: Record<string, unknown>): { event: CardEvent } | { badField: string } {
  const { id, type, occurredAt } = body;
  const data = isObject(body.data) ? body.data : {};
  const { transactionId, cardLast4, merchant } = data;

  if (!isText(id)) return { badField: 'id' };
  if (type !== 'transaction.authorized' && type !== 'transaction.cleared' && type !== 'transaction.reversed') {
    return { badField: 'type' };
  }
  if (typeof occurredAt !== 'string' || Number.isNaN(Date.parse(occurredAt))) return { badField: 'occurredAt' };
  if (!isText(transactionId)) return { badField: 'data.transactionId' };
  const base = { id, occurredAt: new Date(occurredAt).toISOString(), transactionId };

  if (type === 'transaction.reversed') return { event: { ...base, type } };

  const amountCents = parseAmount(data.amount);
  if (type === 'transaction.cleared') {
    if (data.amount !== undefined && amountCents === null) return { badField: 'data.amount' };
    return { event: { ...base, type, amountCents } };
  }

  if (typeof cardLast4 !== 'string' || !/^\d{4}$/.test(cardLast4)) return { badField: 'data.cardLast4' };
  if (!isText(merchant) || merchant.length > 200) return { badField: 'data.merchant' };
  if (amountCents === null) return { badField: 'data.amount' };
  if (data.currency !== 'USD') return { badField: 'data.currency' };
  return { event: { ...base, type, cardLast4, merchant, amountCents } };
}
