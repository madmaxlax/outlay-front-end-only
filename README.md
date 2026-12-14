# Outlay

Outlay is a small expense app for businesses. A card feed reports each card purchase. The employee who made it adds details and submits it as an expense. Their manager approves or rejects it against the team's monthly budget.

Outlay is fictional. The one customer in it, Northwind Traders, is invented, and so are its people and its merchants.

Live demo: https://outlay-expenses.bcgxdemos.com

## This copy runs in the browser

There is no server. The back end runs in the browser tab. SQLite is compiled to WebAssembly by [sql.js](https://sql.js.org) and holds the data in memory. The same services and SQL repositories that a server would run are called from `lib/api-client.ts`.

Nothing is saved. Moving between views keeps your changes. A page reload starts over from the sample data.

The **Swipe a card** button in the bar under the header plays the card feed. Each press sends one signed card event to the card-event service. On an employee's view it uses that person's card, and the purchase appears within three seconds.

## The pages

| Address | Page |
|---|---|
| `/` | Pick who to view as. Lists the ten sample people by team |
| `/employee?user=<id>` | One employee's expenses, grouped by status. Fill in a category and memo, then submit |
| `/manager?user=<id>` | One manager's approval queue and the team's budget for this month |

Both views ask the back end for fresh data every 3 seconds.

## Commands

You need Node 24 or later.

| Command | Does |
|---|---|
| `npm ci` | Installs the packages |
| `npm run dev` | Starts Next.js in development mode at `http://localhost:3000` |
| `npm test` | Runs the `node:test` tests in `tests/`. They use `node:sqlite` in memory |
| `npm run typecheck` | Checks the types |
| `npm run build` | Exports the static site to `out/` |

`npm run dev` and `npm run build` first copy `sql-wasm-browser.wasm` from `node_modules/sql.js` into `public/`.

## Folder map

| Path | Holds |
|---|---|
| `app/` | The pages. `layout.tsx` is the frame with the header, the "View as" picker and the card feed button |
| `components/` | One React component per file |
| `lib/api-client.ts` | The only file the pages and components use to reach the back end |
| `lib/browser-app.ts` | Opens the in-memory database, seeds it and wires the repositories and services |
| `lib/card-feed.ts` | Builds card events the way an outside card feed would |
| `lib/services/` | The rules, for card events, expenses, approvals and budgets |
| `lib/repositories/` | The SQL, one file per table |
| `lib/domain/` | Types, money, expense status and categories |
| `lib/db/` | The schema, the migration runner, the seed data and the sql.js adapter |
| `tests/` | The tests |
| `docs/` | The glossary and a process diagram |

## Known limits

1. A transaction's merchant is the raw text from the card feed. There is no merchant ID and no automatic category.
2. A team's budget is one monthly number. There is no history and no per-category budget.
3. Nothing in the app sends a notification of any kind.
