// The "View as" picker in the header of every page. There is no sign-in, so
// choosing a person here is how someone moves between the employee and
// manager views. It shows the person the address names with ?user=.

'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { loadPeople } from '../lib/api-client.ts';
import type { People } from '../lib/api-client.ts';
import { viewHref } from '../lib/display.ts';

export default function ViewAsSwitcher() {
  const router = useRouter();
  const currentId = useSearchParams().get('user');
  const [people, setPeople] = useState<People | null>(null);

  useEffect(() => {
    loadPeople().then(setPeople);
  }, []);

  const users = people ? people.users : [];
  const teams = people ? people.teams : [];
  const current = users.find((user) => user.id === currentId);

  /** Opens the view of the person who was picked. */
  function open(userId: string) {
    const picked = users.find((user) => user.id === userId);
    if (picked) router.push(viewHref(picked));
  }

  return (
    <label className="switcher">
      View as
      <select value={current ? current.id : ''} disabled={!people} onChange={(event) => open(event.target.value)}>
        {!current && <option value="">Choose a person…</option>}
        {teams.map((team) => (
          <optgroup key={team.id} label={`${team.name} team`}>
            {users
              .filter((user) => user.teamId === team.id)
              .map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}, {user.role}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
