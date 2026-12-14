// The landing page, at /. It asks who to view as and lists the ten seeded
// people by team. Each name is a link to that person's view.

'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { loadPeople } from '../lib/api-client.ts';
import type { People } from '../lib/api-client.ts';
import { viewHref } from '../lib/display.ts';

export default function LandingPage() {
  const [people, setPeople] = useState<People | null>(null);

  useEffect(() => {
    loadPeople().then(setPeople);
  }, []);

  if (!people) return null;

  return (
    <>
      <header className="person">
        <h1>Who do you want to view as?</h1>
        <span>There is no sign-in. Pick a person to see Outlay as they do.</span>
      </header>
      <div className="teams">
        {people.teams.map((team) => (
          <section className="group" key={team.id}>
            <h2>{team.name} team</h2>
            <ul className="rows">
              {people.users
                .filter((user) => user.teamId === team.id)
                .map((user) => (
                  <li className="row who" key={user.id}>
                    <Link href={viewHref(user)}>{user.name}</Link>
                    <span className="muted">{user.role === 'manager' ? 'Manager view' : 'Employee view'}</span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
