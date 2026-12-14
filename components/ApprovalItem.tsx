// One expense in the manager's approval queue, with Approve and Reject.
// Reject opens a reason field in place, and Confirm reject stays off until a
// reason is typed. The reason lives here, so the 3-second refresh keeps it.

'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { approveExpense, rejectExpense } from '../lib/api-client.ts';
import type { Expense } from '../lib/api-client.ts';
import ChargeLine from './ChargeLine.tsx';
import DetailsLine from './DetailsLine.tsx';

interface Props {
  expense: Expense;
  employeeName: string;
  /** The user id of the manager who is deciding. */
  managerId: string;
  /** Called after an approve or a reject, so the page can refresh at once. */
  onChanged: () => Promise<void>;
}

export default function ApprovalItem({ expense, employeeName, managerId, onChanged }: Props) {
  // null while the reason field is closed, the text typed so far while it is open.
  const [reason, setReason] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const reversed = expense.transaction.status === 'reversed';

  /** Runs an approve or a reject, then asks the page to refresh. */
  async function decide(action: () => Promise<Expense>) {
    setSending(true);
    setError('');
    try {
      await action();
    } catch (problem) {
      // The API's own message is shown under the item.
      setError((problem as Error).message);
    }
    await onChanged();
    setSending(false);
  }

  function approve() {
    decide(() => approveExpense(expense.id, managerId));
  }

  function reject(event: FormEvent) {
    event.preventDefault();
    decide(() => rejectExpense(expense.id, managerId, (reason ?? '').trim()));
  }

  return (
    <li className="row">
      <ChargeLine expense={expense} employeeName={employeeName} />
      <div className="decide">
        {reversed && <span className="badge reversed">Reversed</span>}
        <DetailsLine expense={expense} />
        <div className="actions">
          <button className="button primary" disabled={reversed || sending} onClick={approve}>Approve</button>
          <button className="button" disabled={reason !== null} onClick={() => setReason('')}>Reject</button>
        </div>
      </div>
      {reversed && <p className="hint">This charge was reversed, so it can't be approved.</p>}
      {reason !== null && (
        <form className="reject" onSubmit={reject}>
          <label className="field">
            Reason for rejecting, shown to {employeeName}
            <input type="text" maxLength={500} autoFocus value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          <button className="button danger" disabled={sending || reason.trim() === ''}>Confirm reject</button>
          <button className="button" type="button" onClick={() => setReason(null)}>Cancel</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </li>
  );
}
