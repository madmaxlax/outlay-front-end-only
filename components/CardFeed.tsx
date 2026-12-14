// The card feed control in the header. The full app had a command-line
// simulator that posted card events to its webhook. In this browser-only copy
// a button plays that part: each press is one card purchase. On an employee's
// view it uses that person's card, so the purchase appears in front of you.

'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { loadPeople, swipeCard } from '../lib/api-client.ts';
import type { User } from '../lib/api-client.ts';
import { formatMoney } from '../lib/display.ts';

export default function CardFeed() {
  const currentId = useSearchParams().get('user');
  const [users, setUsers] = useState<User[]>([]);
  const [last, setLast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadPeople().then((people) => setUsers(people.users));
  }, []);

  const current = users.find((user) => user.id === currentId);
  const card = current?.cardLast4 ?? undefined;

  async function swipe() {
    setBusy(true);
    try {
      const expense = await swipeCard(card);
      const owner = users.find((user) => user.id === expense.userId);
      setLast(`${expense.transaction.merchant}, ${formatMoney(expense.transaction.amount)}, ${owner?.name ?? 'someone'}`);
    } catch (err) {
      setLast(err instanceof Error ? err.message : 'The card feed failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="feed">
      <button type="button" className="button" disabled={busy || users.length === 0} onClick={swipe}>
        {card ? `Swipe card ${card}` : 'Swipe a card'}
      </button>
      <span className="feed-last" aria-live="polite">{last ?? 'Plays the card feed: one new purchase.'}</span>
    </div>
  );
}
