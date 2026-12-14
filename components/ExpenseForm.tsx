// An expense the employee can still edit: the charge, the manager's reason if
// it was rejected, and the three detail fields with a Submit button. What is
// typed lives in this component, so the 3-second refresh never loses it.

'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { submitExpense, updateExpense } from '../lib/api-client.ts';
import type { Expense } from '../lib/api-client.ts';
import { CATEGORY_LABELS, canSubmit, hasChanged } from '../lib/display.ts';
import ChargeLine from './ChargeLine.tsx';

interface Props {
  expense: Expense;
  /** The name of the manager who rejected it. Left out for an expense that still needs details. */
  rejectedBy?: string;
  /** Called after a submit, so the page can refresh at once. */
  onChanged: () => Promise<void>;
}

export default function ExpenseForm({ expense, rejectedBy, onChanged }: Props) {
  const [typed, setTyped] = useState({
    category: expense.category ?? '',
    memo: expense.memo ?? '',
    receiptNote: expense.receiptNote ?? '',
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  /** Saves the details, then submits the expense, then asks the page to refresh. */
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      await updateExpense(expense.id, typed);
      await submitExpense(expense.id);
    } catch (problem) {
      // The API's own message is shown under the form.
      setError((problem as Error).message);
    }
    await onChanged();
    setSending(false);
  }

  return (
    <li className="row">
      <ChargeLine expense={expense} />
      {rejectedBy && (
        <p className="reason">
          <strong>Rejected by {rejectedBy}: </strong>
          {expense.decisionReason}
        </p>
      )}
      <form className="fields" onSubmit={submit}>
        <label className="field">
          Category
          <select value={typed.category} onChange={(event) => setTyped({ ...typed, category: event.target.value })}>
            <option value="">Choose…</option>
            {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Memo
          <input
            type="text"
            maxLength={500}
            placeholder="What was it for?"
            value={typed.memo}
            onChange={(event) => setTyped({ ...typed, memo: event.target.value })}
          />
        </label>
        <label className="field">
          Receipt note
          <input
            type="text"
            maxLength={500}
            placeholder="Where the receipt is"
            value={typed.receiptNote}
            onChange={(event) => setTyped({ ...typed, receiptNote: event.target.value })}
          />
        </label>
        <button className="button primary" disabled={sending || !canSubmit(typed, expense)}>
          {rejectedBy ? 'Resubmit' : 'Submit'}
        </button>
        {rejectedBy && !hasChanged(typed, expense) && <p className="hint">Change the details to resubmit</p>}
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </li>
  );
}
