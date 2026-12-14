// The first line of an expense: the merchant, the time and the amount, as the
// card feed sent them. The merchant text is shown exactly as it arrived. The
// manager's queue puts the employee's name first.

import type { Expense } from '../lib/api-client.ts';
import { formatDate, formatMoney } from '../lib/display.ts';

export default function ChargeLine({ expense, employeeName }: { expense: Expense; employeeName?: string }) {
  const { merchant, amount, authorizedAt, reversedAt } = expense.transaction;
  return (
    <div className={employeeName ? 'charge with-name' : 'charge'}>
      {employeeName && <span className="employee">{employeeName}</span>}
      <span className="merchant">{merchant}</span>
      <span className="date">{reversedAt && !employeeName ? `Reversed ${formatDate(reversedAt)}` : formatDate(authorizedAt)}</span>
      <span className={reversedAt ? 'amount reversed' : 'amount'}>{formatMoney(amount)}</span>
    </div>
  );
}
