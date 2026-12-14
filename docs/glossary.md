# Outlay glossary

The terms you meet on the pages, in the documents and in the code, with the meaning each has in Outlay. Outlay is a fictional expense app used for teaching, and every person, merchant and customer named in it is invented.

| Term | Meaning in Outlay |
|---|---|
| API client | The file `lib/api-client.ts`, the one place the pages and components call the API from. |
| App Router | The part of Next.js that turns the folders under `app/` into addresses, so that `app/manager/page.tsx` is the page at `/manager`. |
| Approval queue | The list in the manager view of the team's submitted expenses, newest first, each with Approve and Reject. |
| Approved | The final expense status, set when a manager accepts a submitted expense, after which its amount counts as spent. |
| Authorized | The first transaction status, set when the card was used and the purchase has not settled yet. |
| Budget | The one amount a team may spend in a month, stored as a single number per team. |
| Budget panel | The box in the manager view that shows budget, spent, pending and remaining for the team's current month. |
| Card feed | The outside system that reports card activity to Outlay by posting card events to the webhook. |
| Card last four | The last four digits of an employee's card, which is the only card data Outlay holds and the way a card event finds its cardholder. |
| Category | One of six fixed labels (meals, travel, software, office supplies, client entertainment, other) that an employee picks for an expense by hand. |
| Cents | The whole-number unit the server uses for money, so that $12.50 is stored as 1250. |
| Cleared | The transaction status after the purchase has settled and its final amount is known. |
| Client component | A React component that runs in the browser. Outlay's pages are client components, so they and the components they use run in the browser and get their data by calling the API. |
| Component | A file in `components/` that draws one piece of a page, such as the budget panel. |
| Customer | The business that uses Outlay, of which one is seeded, the invented Northwind Traders. |
| Decision reason | The text a manager must give when rejecting an expense, shown to the employee on the rejected expense. |
| Development mode | The way Outlay runs Next.js, in which a saved edit to a file shows without a restart. |
| Duplicate event | A card event whose id the app has already received, which gets a 200 response and changes nothing. |
| Employee | A seeded user who holds a card and whose card transactions become expenses, four to a team. |
| Employee view | The page at `/employee`, with one person's expenses grouped by status and a form on each one that can still be edited. |
| End-to-end test | A test in `e2e/` that opens the app in a real browser and clicks through it as a person would. `npm run e2e` runs them against a separate copy of the app on port 4311 with its own database. |
| Event id | The card feed's own id for one card event, such as `evt_01HZX...`, by which the app recognises a duplicate. |
| Expense | The claim for one card transaction, carrying the category, memo and receipt note the employee adds and the manager's decision. |
| Expense status | The stage an expense has reached, one of needs details, submitted, approved or rejected. |
| Feed simulator | The **Swipe a card** button. It plays the card feed by handing one signed card event to the card-event service. |
| HMAC signature | A code worked out from the event body and a shared secret, sent in the `X-Outlay-Signature` header, that proves a card event came from the card feed unchanged. |
| Hot reload | What development mode does when a file is saved. Next.js loads the changed file again and the open page updates on its own. |
| Known limit | One of the three real gaps left in the app on purpose, listed in `README.md`, in `AGENTS.md` and in `docs/architecture.md`. |
| Manager | A seeded user who approves or rejects the expenses of the one team they manage and who holds no card. |
| Manager view | The page at `/manager`, with the team's approval queue and its budget panel. |
| Memo | The employee's short text saying what the expense was for, required before the expense can be submitted. |
| Merchant (raw text) | The seller's name exactly as the card feed sent it, such as `HARBOR ST COFFEE #4`, so that one shop can appear under several spellings. |
| Migration | A numbered SQL file in `lib/db/migrations/` that creates the database tables and that the app runs once. |
| Needs details | The status every new expense starts in, until the employee adds a category and a memo and submits it. |
| Next.js | The web framework Outlay is built on, at version 16.5.1. This copy is exported as static pages, and the back end runs in the browser. |
| `node_modules` | The folder that holds Next.js, React, TypeScript and Playwright. Running `npm ci` once puts it there, and after that nothing more is installed or downloaded. |
| Page | A `page.tsx` file under `app/`, served at the address its folder spells. Outlay has three, at `/`, `/employee` and `/manager`. |
| Pending | The budget figure that adds up the team's expenses for the month that are in needs details or submitted. |
| Playwright | The tool that runs the end-to-end tests. It drives the Chrome or Edge already installed on the computer and downloads no browser of its own. |
| Polling | The way the two views stay current, by asking the API for fresh data every 3 seconds. |
| React | The library the pages and components are written with. |
| Receipt note | The employee's optional text saying where the receipt is, since Outlay stores no receipt file. |
| Rejected | The expense status after a manager declines a submitted expense with a reason, from which the employee can edit it and submit it again. |
| Remaining | The budget figure left for the month, worked out as budget minus spent minus pending, and negative when spent plus pending is more than the budget. |
| Repository | A file in `lib/repositories/` that holds all the SQL for one database table. |
| Reversed | The transaction status after a purchase was undone, which takes its expense out of every budget figure and stops it being submitted or approved. |
| Route handler | A `route.ts` file under `app/` that answers one HTTP address, with one exported function for each method it takes, such as `GET` or `POST`. |
| Seed data | The invented teams, people, transactions and expenses the database is filled with when it is created. |
| Service | A file in `lib/services/` that holds the rules for one area, such as who may approve an expense. |
| Spent | The budget figure that adds up the team's approved expenses for the month. |
| Submitted | The expense status after the employee sends an expense to the manager, while it waits in the approval queue. |
| Team | A group of one manager and four employees with one monthly budget, of which Sales and Operations are seeded. |
| Transaction | One card purchase as the card feed reported it, with a merchant, an amount and a status. |
| Transaction status | The stage a card purchase has reached, one of authorized, cleared or reversed. |
| UTC month | A calendar month by UTC time, which is how the budget decides the month a transaction was authorized in. |
| View as | The switcher in the header of every page that picks which seeded person you see the app as, standing in for sign-in. |
| Webhook | The address `POST /webhooks/card-events`, where the card feed sends card events to Outlay. |
| Webhook event outcome | The record in the `webhook_events` table of what the app did with a received card event, namely accepted, ignored or one of four rejected values. |
