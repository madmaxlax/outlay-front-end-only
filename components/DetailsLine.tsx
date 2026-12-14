// The details a person added to an expense, as one line of text: the
// category, the memo and the receipt note.

import type { Expense } from '../lib/api-client.ts';
import { formatCategory } from '../lib/display.ts';

export default function DetailsLine({ expense }: { expense: Expense }) {
  if (!expense.category && !expense.memo && !expense.receiptNote) {
    return <p className="details muted">No details added</p>;
  }
  return (
    <p className="details">
      <span className="category">{formatCategory(expense.category)}</span>
      {expense.memo && <span>{expense.memo}</span>}
      {expense.receiptNote && <span className="muted">Receipt note: {expense.receiptNote}</span>}
    </p>
  );
}
