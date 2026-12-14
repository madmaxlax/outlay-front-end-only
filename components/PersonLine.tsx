// The line at the top of a view saying whose view it is: the name, the team,
// and the card's last four digits for someone who has a card.

import type { Team, User } from '../lib/api-client.ts';

export default function PersonLine({ user, team }: { user: User; team: Team }) {
  return (
    <header className="person">
      <h1>{user.name}</h1>
      <span>{user.role === 'manager' ? `Manager, ${team.name} team` : `${team.name} team`}</span>
      {user.cardLast4 !== null && (
        <span>
          Card <span className="card-number">•••• {user.cardLast4}</span>
        </span>
      )}
    </header>
  );
}
