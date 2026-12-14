// The team's budget for one month: four figures and one bar. One number per
// team per month is all the app knows. There is no history and no split by
// category.

import type { Budget } from '../lib/api-client.ts';
import { barShares, formatMoney, formatMonth } from '../lib/display.ts';

export default function BudgetPanel({ budget, teamName }: { budget: Budget; teamName: string }) {
  const shares = barShares(budget);
  const spent = formatMoney(budget.spent);
  const pending = formatMoney(budget.pending);
  const remaining = formatMoney(budget.remaining);

  return (
    <section>
      <h2 className="budget-title">
        {teamName} budget <span className="muted">{formatMonth(budget.month)}</span>
      </h2>
      <div className="budget">
        <p className="headline">{remaining} remaining</p>
        <div className="bar" role="img" aria-label={`Spent ${spent}, pending ${pending}, remaining ${remaining}`}>
          <span className="spent" style={{ width: `${shares.spent}%` }} />
          <span className="pending" style={{ width: `${shares.pending}%` }} />
        </div>
        <dl className="figures">
          <div>
            <dt><span className="swatch spent" />Spent</dt>
            <dd>{spent}</dd>
          </div>
          <div>
            <dt><span className="swatch pending" />Pending</dt>
            <dd>{pending}</dd>
          </div>
          <div>
            <dt><span className="swatch remaining" />Remaining</dt>
            <dd>{remaining}</dd>
          </div>
          <div className="total">
            <dt><span className="swatch" />Budget</dt>
            <dd>{formatMoney(budget.budget)}</dd>
          </div>
        </dl>
        <p className="caption">Spent is approved expenses. Pending is not yet approved.</p>
      </div>
    </section>
  );
}
