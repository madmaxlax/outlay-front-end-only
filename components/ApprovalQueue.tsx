// The manager's approval queue: the team's submitted expenses, newest first,
// each with Approve and Reject.

import type { Expense, User } from '../lib/api-client.ts';
import ApprovalItem from './ApprovalItem.tsx';

interface Props {
  /** The team's submitted expenses, as the API sent them. */
  queue: Expense[];
  /** Everyone, so each expense can show the name of the person who spent. */
  users: User[];
  managerId: string;
  teamName: string;
  /** Called after the manager approves or rejects an expense. */
  onChanged: () => Promise<void>;
}

export default function ApprovalQueue({ queue, users, managerId, teamName, onChanged }: Props) {
  return (
    <section>
      <h2>Approval queue</h2>
      {queue.length === 0 ? (
        <p className="empty">Nothing is waiting for approval. Expenses the {teamName} team submits appear here.</p>
      ) : (
        <ul className="rows">
          {queue.map((expense) => (
            <ApprovalItem
              key={expense.id}
              expense={expense}
              employeeName={users.find((person) => person.id === expense.userId)?.name ?? 'Unknown person'}
              managerId={managerId}
              onChanged={onChanged}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
