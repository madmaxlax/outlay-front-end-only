// The card feed, played in the browser. It builds card events the way an
// outside card feed would and signs each one with the shared secret, so the
// card-event service receives exactly what the webhook used to receive.
// Lifted from the command-line feed simulator of the full app.

import type { Clock } from './config.ts';
import { formatAmount } from './domain/money.ts';

const SCENARIOS = ['mixed', 'reversal', 'duplicate'] as const;
export type Scenario = (typeof SCENARIOS)[number];
export type CardEventType = 'transaction.authorized' | 'transaction.cleared' | 'transaction.reversed';

/** One card event, in the shape the contract gives for the inbound webhook. */
export interface CardEvent {
  id: string;
  type: CardEventType;
  occurredAt: string;
  data: { transactionId: string; cardLast4: string; merchant: string; amount: string; currency: 'USD' };
}

/** An event waiting to be sent. It gets its occurredAt at the moment it goes out. */
export type PlannedEvent = Omit<CardEvent, 'occurredAt'>;


// Merchant text as a card feed sends it: store numbers, payment prefixes, cut-off words. Three
// are the same coffee shop. Every name is invented. Amounts are a range in whole cents.
const MERCHANTS = [
  { text: 'HARBOR ST COFFEE #4', minCents: 350, maxCents: 1800 },
  { text: 'Harbor Street Coffee', minCents: 350, maxCents: 1800 },
  { text: 'POS*HARBORSTCOFFEE', minCents: 350, maxCents: 1800 },
  { text: 'TALLGRASS AIRWYS 02744188', minCents: 18000, maxCents: 64000 },
  { text: 'GREY HERON INN DENVER CO', minCents: 14000, maxCents: 42000 },
  { text: 'WAYFINCH *RIDE 8H2KQ', minCents: 900, maxCents: 4800 },
  { text: 'LEDGERLOOM.IO SUBSCRIPTN', minCents: 2900, maxCents: 9900 },
  { text: 'Tabularo *Pro Plan Mthly', minCents: 1200, maxCents: 4900 },
  { text: 'PAPER & PINE OFFICE #212', minCents: 800, maxCents: 14000 },
  { text: 'DINE*THE COPPER LADLE', minCents: 1800, maxCents: 9500 },
  { text: 'TBL*NONNA BEAS KITCHEN', minCents: 1400, maxCents: 7200 },
  { text: '5TH & ALDER PARKING GAR', minCents: 600, maxCents: 3800 },
  { text: 'INKWELL PRINT&COPY TACOMA', minCents: 1500, maxCents: 22000 },
  { text: 'Saltmarsh Bindery & Sign', minCents: 2500, maxCents: 18000 },
];
const MERCHANT_WIDTH = Math.max(...MERCHANTS.map((merchant) => merchant.text.length));

/** A card purchase the feed knows about, before it is turned into events. */
interface Purchase { transactionId: string; cardLast4: string; merchant: string; amountCents: number }

function newId(prefix: 'evt' | 'txn'): string {
  return `${prefix}_${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`;
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

function newPurchase(cards: string[], random: () => number): Purchase {
  const merchant = pick(MERCHANTS, random);
  const amountCents = merchant.minCents + Math.floor(random() * (merchant.maxCents - merchant.minCents + 1));
  return { transactionId: newId('txn'), cardLast4: pick(cards, random), merchant: merchant.text, amountCents };
}

function toEvent(type: CardEventType, purchase: Purchase): PlannedEvent {
  const { transactionId, cardLast4, merchant, amountCents } = purchase;
  const data = { transactionId, cardLast4, merchant, amount: formatAmount(amountCents), currency: 'USD' as const };
  return { id: newId('evt'), type, data };
}

// The events for one run, in sending order. `cards` are the last-four digits
// the feed may use. `random` works like Math.random; tests pass their own.
export function buildEvents(scenario: Scenario, count: number, cards: string[], random: () => number): PlannedEvent[] {
  const events: PlannedEvent[] = [];
  const uncleared: Purchase[] = [];
  while (events.length < count) {
    if (scenario === 'mixed' && events.length % 3 === 2 && uncleared.length > 0) {
      // Every third event clears the oldest open purchase. About half of
      // the clears come back a little higher: a tip or a currency adjustment.
      const purchase = uncleared.shift() as Purchase;
      const tipPercent = random() < 0.5 ? 5 + Math.floor(random() * 16) : 0;
      const amountCents = purchase.amountCents + Math.ceil((purchase.amountCents * tipPercent) / 100);
      events.push(toEvent('transaction.cleared', { ...purchase, amountCents }));
      continue;
    }
    const purchase = newPurchase(cards, random);
    const authorized = toEvent('transaction.authorized', purchase);
    events.push(authorized);
    if (scenario === 'mixed') uncleared.push(purchase);
    if (scenario === 'reversal') events.push(toEvent('transaction.reversed', purchase));
    // The very same object again. main() spots that and resends the same bytes.
    if (scenario === 'duplicate') events.push(authorized);
  }
  return events.slice(0, count);
}

/** The event as it goes on the wire, timed by `clock` at the moment of sending. */
export function stamp(planned: PlannedEvent, clock: Clock): CardEvent {
  return { id: planned.id, type: planned.type, occurredAt: clock().toISOString(), data: planned.data };
}
