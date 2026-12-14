// The manager view, at /manager?user=<id>: the team's approval queue with the
// team's budget beside it. It asks the API for both again every 3 seconds,
// so an expense an employee submits appears without a reload.

'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import ApprovalQueue from '../../components/ApprovalQueue.tsx';
import BudgetPanel from '../../components/BudgetPanel.tsx';
import PersonLine from '../../components/PersonLine.tsx';
import { getTeamBudget, listExpenses, loadPeople } from '../../lib/api-client.ts';
import type { Budget, Expense, People, Team, User } from '../../lib/api-client.ts';
import { viewHref } from '../../lib/display.ts';

const REFRESH_MS = 3000;

/** Works out who the address names, then shows that manager's team. */
export default function ManagerPage() {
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
  if (user.role !== 'manager') {
    return (
      <p className="notice">
        {user.name} is an employee. <Link href={viewHref(user)}>Open the employee view</Link>.
      </p>
    );
  }
  // The key makes React start the view from nothing when the person changes.
  return <ManagerTeam key={user.id} user={user} team={team} users={people.users} />;
}

/** One team's queue and budget, refreshed every 3 seconds and after each decision. */
function ManagerTeam({ user, team, users }: { user: User; team: Team; users: User[] }) {
  const [queue, setQueue] = useState<Expense[] | null>(null);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [unreachable, setUnreachable] = useState(false);

  async function refresh() {
    try {
      const [submitted, figures] = await Promise.all([listExpenses({ teamId: team.id, status: 'submitted' }), getTeamBudget(team.id)]);
      setQueue(submitted);
      setBudget(figures);
      setUnreachable(false);
    } catch {
      // The last answer stays on screen and the next refresh tries again.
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
      {queue && budget && (
        <div className="manager">
          <ApprovalQueue queue={queue} users={users} managerId={user.id} teamName={team.name} onChanged={refresh} />
          <BudgetPanel budget={budget} teamName={team.name} />
        </div>
      )}
    </>
  );
}
