// The employee view, at /employee?user=<id>: one person's expenses grouped by
// status. It asks the API for them again every 3 seconds, so a charge from
// the card feed appears without a reload.

'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import ExpenseList from '../../components/ExpenseList.tsx';
import PersonLine from '../../components/PersonLine.tsx';
import { listExpenses, loadPeople } from '../../lib/api-client.ts';
import type { Expense, People, Team, User } from '../../lib/api-client.ts';
import { viewHref } from '../../lib/display.ts';

const REFRESH_MS = 3000;

/** Works out who the address names, then shows that person's expenses. */
export default function EmployeePage() {
  const userId = useSearchParams().get('user');
  const [people, setPeople] = useState<People | null>(null);

  useEffect(() => {
    loadPeople().then(setPeople);
  }, []);

  if (!people) return null;
  const user = people.users.find((person) => person.id === userId);
  const team = people.teams.find((candidate) => candidate.id === user?.teamId);
  if (!user || !team) {
    return (
      <p className="notice">
        This address does not name anyone at Northwind Traders. <Link href="/">Choose who to view as</Link>.
      </p>
    );
  }
  if (user.role !== 'employee') {
    return (
      <p className="notice">
        {user.name} is a manager. <Link href={viewHref(user)}>Open the manager view</Link>.
      </p>
    );
  }
  // The key makes React start the view from nothing when the person changes.
  return <EmployeeExpenses key={user.id} user={user} team={team} users={people.users} />;
}

/** One employee's expenses, refreshed every 3 seconds and after each submit. */
function EmployeeExpenses({ user, team, users }: { user: User; team: Team; users: User[] }) {
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [unreachable, setUnreachable] = useState(false);

  async function refresh() {
    try {
      setExpenses(await listExpenses({ userId: user.id }));
      setUnreachable(false);
    } catch {
      // The last list stays on screen and the next refresh tries again.
      setUnreachable(true);
    }
  }

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <PersonLine user={user} team={team} />
      {unreachable && <p className="notice">Can't reach the Outlay server. Retrying…</p>}
      {expenses && <ExpenseList expenses={expenses} users={users} onChanged={refresh} />}
    </>
  );
}
