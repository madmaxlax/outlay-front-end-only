// One person's expenses, grouped by status. An expense that needs details or
// was rejected is shown as a form. The others are shown as plain rows.

import type { Expense, User } from '../lib/api-client.ts';
import { GROUP_LABELS, groupExpenses } from '../lib/display.ts';
import ChargeLine from './ChargeLine.tsx';
import DetailsLine from './DetailsLine.tsx';
import ExpenseForm from './ExpenseForm.tsx';

interface Props {
  expenses: Expense[];
  /** Everyone, so a rejected expense can name the manager who rejected it. */
  users: User[];
  /** Called after the person submits an expense. */
  onChanged: () => Promise<void>;
}

export default function ExpenseList({ expenses, users, onChanged }: Props) {
  // An empty group is left out, except the first. That is where new charges land.
  const groups = groupExpenses(expenses).filter((group) => group.expenses.length > 0 || group.key === 'needs_details');

  /** The row for one expense: a form in the two groups a person can still edit. */
  function row(expense: Expense, editable: boolean) {
    if (!editable) {
      return (
        <li className="row" key={expense.id}>
          <ChargeLine expense={expense} />
          <DetailsLine expense={expense} />
        </li>
      );
    }
    const manager = users.find((person) => person.id === expense.decidedBy);
    const rejectedBy = expense.status === 'rejected' ? (manager?.name ?? 'your manager') : undefined;
    return <ExpenseForm key={expense.id} expense={expense} rejectedBy={rejectedBy} onChanged={onChanged} />;
  }

  return (
    <>
      {groups.map((group) => (
        <section className="group" key={group.key}>
          <h2>
            <span className={`badge ${group.key}`}>{GROUP_LABELS[group.key]}</span>
          </h2>
          {group.expenses.length === 0 ? (
            <p className="empty">Nothing needs details. New card charges appear here.</p>
          ) : (
            <ul className="rows">
              {group.expenses.map((expense) => row(expense, group.key === 'needs_details' || group.key === 'rejected'))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}
