// The data a new database starts with: one customer (Northwind Traders),
// two teams, ten people, and about forty card transactions with their
// expenses, spread over last month and this month up to today.
// Everything is invented. The same `today` always gives the same rows.

import { now } from '../config.ts';
import type { Category } from '../domain/categories.ts';
import type { ExpenseStatus } from '../domain/expense-status.ts';
import type { Role, Team, TransactionStatus, User } from '../domain/types.ts';
import { createExpenseRepository } from '../repositories/expenses.ts';
import { createTeamRepository } from '../repositories/teams.ts';
import { createTransactionRepository } from '../repositories/transactions.ts';
import { createUserRepository } from '../repositories/users.ts';
import { inTransaction } from './connection.ts';
import type { Database } from './connection.ts';

// Money is whole cents, written here as dollars_cents: 12_000_00 is $12,000.00.
const TEAMS: Team[] = [
  { id: 'team_sales', name: 'Sales', monthlyBudgetCents: 12_000_00 },
  { id: 'team_ops', name: 'Operations', monthlyBudgetCents: 8_000_00 },
];

type PersonRow = [teamId: string, role: Role, name: string, cardLast4: string | null];

// Ids and emails are made from the name: usr_marcus_bell, marcus.bell@northwind.example.
// Managers approve expenses and carry no card.
//   team          role        name              card
const PEOPLE: PersonRow[] = [
  ['team_sales', 'manager',  'Deepa Krishnan', null],
  ['team_sales', 'employee', 'Marcus Bell',    '4821'],
  ['team_sales', 'employee', 'Elena Petrakis', '7306'],
  ['team_sales', 'employee', 'Kenji Morita',   '1954'],
  ['team_sales', 'employee', 'Aaliyah Brooks', '6627'],
  ['team_ops',   'manager',  'Ingrid Solheim', null],
  ['team_ops',   'employee', 'Mateo Alvarez',  '3418'],
  ['team_ops',   'employee', 'Chidi Okonkwo',  '9072'],
  ['team_ops',   'employee', 'Hannah Weiss',   '5583'],
  ['team_ops',   'employee', 'Samir Haddad',   '2269'],
];

type TransactionRow = [
  when: number, who: string, merchant: string, amountCents: number, card: TransactionStatus, expense: ExpenseStatus,
  category?: Category, memo?: string, receiptNote?: string, reason?: string,
];

// One line per card transaction, oldest first. Each one gets one expense. The columns:
//   when      where the purchase falls in its window, from 0 (the start) to 1 (the end).
//             Last month's window is the whole month; this month's runs from the 1st to today.
//   who       the cardholder's first name
//   merchant  raw text as a card feed sends it, so one shop appears under several spellings
//   amount    whole cents, written dollars_cents: 684_40 is $684.40
//   card      how far the transaction got: authorized, cleared or reversed
//   expense   the expense's status
//   then category, memo and receipt note (missing until the employee fills them in),
//   and the manager's reason on a rejected expense.
const LAST_MONTH: TransactionRow[] = [
  [0.03, 'Kenji',   'TALLGRASS AIRWYS 02744188', 486_20, 'cleared',  'approved', 'travel', 'Flight to Denver for the Kestrel Foods discovery visit', 'PDF in the shared receipts folder'],
  [0.07, 'Hannah',  'HARBOR ST COFFEE #4',         9_75, 'cleared',  'approved', 'meals', 'Coffee with the new dock supervisor', 'Paper receipt handed to Ingrid'],
  [0.11, 'Mateo',   'IRONBRIDGE TOOL&SUPPLY',    318_40, 'cleared',  'approved', 'other', 'Pallet jack wheels and strapping', 'Photo in the ops receipts channel'],
  [0.15, 'Kenji',   'GREY HERON INN DENVER CO',  412_60, 'cleared',  'approved', 'travel', 'Two nights in Denver for the Kestrel Foods discovery visit', 'PDF in the shared receipts folder'],
  [0.19, 'Kenji',   'WAYFINCH *RIDE 8H2KQ',       34_10, 'cleared',  'approved', 'travel', 'Ride from Denver airport to the Kestrel Foods office', 'Receipt emailed to accounts'],
  [0.24, 'Aaliyah', 'DINE*THE COPPER LADLE',     268_45, 'cleared',  'approved', 'client_entertainment', 'Dinner with the Halvorsen Marine buyers, 4 people', 'Photo in the sales receipts channel'],
  [0.28, 'Samir',   'TAMARACK COURIER SVC',       62_00, 'cleared',  'approved', 'other', 'Same-day courier for signed customs forms', 'PDF in the shared receipts folder'],
  [0.33, 'Chidi',   'PAPER & PINE OFFICE #212',  143_88, 'cleared',  'approved', 'office_supplies', 'Label rolls and toner for the shipping desk', 'Photo in the ops receipts channel'],
  [0.37, 'Marcus',  'Harbor Street Coffee',       18_40, 'cleared',  'rejected', 'meals', 'Coffee', 'No receipt', 'Coffee on your own is not a business expense. Claim it only when you are with a client or the team.'],
  [0.42, 'Elena',   'LEDGERLOOM.IO SUBSCRIPTN',   89_00, 'cleared',  'approved', 'software', 'Extra seat on the forecasting tool for the new account rep', 'Invoice PDF in the shared receipts folder'],
  [0.47, 'Mateo',   'NORTHSIDE EQUIPMNT RNTL',   540_00, 'cleared',  'approved', 'other', 'Forklift hire for the quarterly stock count', 'Invoice PDF in the shared receipts folder'],
  [0.52, 'Elena',   'TBL*NONNA BEAS KITCHEN',     96_30, 'cleared',  'approved', 'client_entertainment', 'Lunch with the purchasing lead at Castellan Hardware', 'Photo in the sales receipts channel'],
  [0.56, 'Hannah',  'FIG AND EMBER CATERING',    385_00, 'cleared',  'approved', 'meals', 'Lunch for the warehouse safety training, 22 people', 'Invoice PDF in the shared receipts folder'],
  [0.61, 'Aaliyah', 'Saltmarsh Bindery & Sign',  212_50, 'cleared',  'approved', 'other', 'Banner and table signs for the regional trade show', 'PDF in the shared receipts folder'],
  [0.65, 'Samir',   'POS*HARBORSTCOFFEE',         23_60, 'cleared',  'approved', 'meals', 'Coffees for the Monday carrier meeting, 5 people', 'Photo in the ops receipts channel'],
  [0.70, 'Marcus',  'Tallgrass Airways',         529_80, 'reversed', 'needs_details'],
  [0.74, 'Chidi',   'Tabularo *Pro Plan Mthly',   49_00, 'cleared',  'approved', 'software', 'Stock spreadsheet tool, one seat for the dispatch desk', 'Receipt emailed to accounts'],
  [0.79, 'Elena',   '5TH & ALDER PARKING GAR',    28_00, 'cleared',  'approved', 'travel', 'Parking for the Castellan Hardware site visit', 'Photo in the sales receipts channel'],
  [0.84, 'Mateo',   'TBL*NONNA BEAS KITCHEN',     74_25, 'cleared',  'rejected', 'meals', 'Team lunch', 'Photo in the ops receipts channel', 'Team lunches need my OK beforehand, and this one was not agreed.'],
  [0.89, 'Aaliyah', 'Wayfinch Rides',             27_85, 'cleared',  'needs_details'],
  [0.94, 'Marcus',  'FIG AND EMBER CATERING',    264_00, 'cleared',  'approved', 'client_entertainment', 'Lunch for the Castellan Hardware product demo, 12 people', 'Invoice PDF in the shared receipts folder'],
];

const THIS_MONTH: TransactionRow[] = [
  [0.03, 'Aaliyah', 'LEDGERLOOM.IO SUBSCRIPTN', 3480_00, 'cleared',    'approved', 'software', 'Annual licence for the sales forecasting tool, 8 seats', 'Invoice PDF in the shared receipts folder'],
  [0.07, 'Mateo',   'IRONBRIDGE TOOL&SUPPLY',   1862_00, 'cleared',    'approved', 'other', 'Racking for the new returns bay', 'Invoice PDF in the shared receipts folder'],
  [0.11, 'Marcus',  'TALLGRASS AIRWYS 02744188', 684_40, 'cleared',    'approved', 'travel', 'Flight to Denver for the Kestrel Foods pitch', 'PDF in the shared receipts folder'],
  [0.15, 'Samir',   'TAMARACK COURIER SVC',      118_00, 'cleared',    'rejected', 'other', 'Courier', 'PDF in the shared receipts folder', 'Which shipment was this for? Add the order number and resubmit.'],
  [0.19, 'Hannah',  'NORTHSIDE EQUIPMNT RNTL',  1060_00, 'cleared',    'approved', 'other', 'Second forklift for the stock count, one week', 'Invoice PDF in the shared receipts folder'],
  [0.24, 'Elena',   'TBL*NONNA BEAS KITCHEN',    186_50, 'cleared',    'rejected', 'client_entertainment', 'Client lunch', 'Photo in the sales receipts channel', 'Which client was this for? Add the name and resubmit.'],
  [0.29, 'Chidi',   'PAPER & PINE OFFICE #212',  236_45, 'cleared',    'submitted', 'office_supplies', 'Thermal label rolls and a replacement label printer', 'Photo in the ops receipts channel'],
  [0.34, 'Kenji',   'Tallgrass Airways',         534_20, 'cleared',    'submitted', 'travel', 'Flight to Chicago for the Tolliver Brewing quarterly review', 'PDF in the shared receipts folder'],
  [0.39, 'Chidi',   'TAMARACK COURIER SVC',       84_00, 'reversed',   'needs_details'],
  [0.44, 'Hannah',  'FIG AND EMBER CATERING',    420_00, 'cleared',    'submitted', 'meals', 'Lunch for the forklift refresher training, 24 people', 'Invoice PDF in the shared receipts folder'],
  [0.49, 'Aaliyah', 'DINE*THE COPPER LADLE',     742_30, 'cleared',    'submitted', 'client_entertainment', 'Dinner with the Halvorsen Marine buying team, 6 people', 'Photo in the sales receipts channel'],
  [0.54, 'Samir',   'PAPER & PINE OFFICE #212',   46_80, 'cleared',    'needs_details'],
  [0.59, 'Mateo',   'Tabularo *Pro Plan Mthly',  147_00, 'cleared',    'submitted', 'software', 'Stock spreadsheet tool, three seats for the dispatch desk', 'Receipt emailed to accounts'],
  [0.64, 'Marcus',  'Grey Heron Inn & Suites',   612_40, 'cleared',    'needs_details'],
  [0.69, 'Elena',   'INKWELL PRINT&COPY TACOMA', 264_00, 'cleared',    'submitted', 'other', 'Proposal booklets for the Kestrel Foods pitch', 'PDF in the shared receipts folder'],
  [0.74, 'Chidi',   'Harbor Street Coffee',       11_25, 'cleared',    'needs_details'],
  [0.79, 'Kenji',   'WAYFINCH *RIDE 8H2KQ',       38_75, 'cleared',    'needs_details'],
  [0.84, 'Mateo',   'IRONBRIDGE TOOL&SUPPLY',    212_75, 'authorized', 'needs_details'],
  [0.89, 'Elena',   '5TH & ALDER PARKING GAR',    24_00, 'authorized', 'needs_details'],
  [0.93, 'Hannah',  'Wayfinch Rides',             29_40, 'authorized', 'needs_details'],
  [0.97, 'Aaliyah', 'HARBOR ST COFFEE #4',        14_85, 'authorized', 'needs_details'],
  [0.99, 'Marcus',  'HARBOR ST COFFEE #4',        12_50, 'authorized', 'needs_details'],
];

const DAY_MS = 24 * 60 * 60 * 1000;

function toUser([teamId, role, name, cardLast4]: PersonRow): User {
  const [first, last] = name.toLowerCase().split(' ');
  return { id: `usr_${first}_${last}`, name, email: `${first}.${last}@northwind.example`, role, teamId, cardLast4 };
}

/** Fills an empty, migrated database. `today` decides which two months the transactions fall in. */
export function seed(db: Database, today: Date = now()): void {
  const teams = createTeamRepository(db);
  const users = createUserRepository(db);
  const transactions = createTransactionRepository(db);
  const expenses = createExpenseRepository(db);

  const people = PEOPLE.map(toUser);
  const todayMs = today.getTime();
  const thisMonthStart = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1);
  const lastMonthStart = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1);
  // Dates are a fraction of a window, not "N days ago", so the seed also works on the 1st.
  const rows = [
    ...LAST_MONTH.map((row) => ({ row, from: lastMonthStart, to: thisMonthStart })),
    ...THIS_MONTH.map((row) => ({ row, from: thisMonthStart, to: todayMs })),
  ];

  inTransaction(db, () => {
    for (const team of TEAMS) teams.insert(team);
    for (const person of people) users.insert(person);

    rows.forEach(({ row, from, to }, index) => {
      const [when, who, merchant, amountCents, card, status, category, memo, receiptNote, reason] = row;
      const owner = people.find((person) => person.name.startsWith(`${who} `));
      const manager = people.find((person) => person.role === 'manager' && person.teamId === owner?.teamId);
      if (!owner || !manager) throw new Error(`Seed row ${index + 1} names "${who}", who is not in PEOPLE.`);

      const number = String(index + 1).padStart(3, '0');
      const authorizedMs = from + Math.round(when * (to - from));
      // What happens after the purchase comes a day or two later, but never after today:
      // each step is capped at a share of the time between the purchase and today.
      const later = (days: number, share: number): string =>
        new Date(authorizedMs + Math.min(days * DAY_MS, Math.round(share * (todayMs - authorizedMs)))).toISOString();
      const submitted = status !== 'needs_details';
      const decided = status === 'approved' || status === 'rejected';

      transactions.insert({
        id: `txn_seed_${number}`,
        userId: owner.id,
        merchant,
        amountCents,
        currency: 'USD',
        status: card,
        authorizedAt: new Date(authorizedMs).toISOString(),
        clearedAt: card === 'cleared' ? later(1.25, 0.4) : null,
        reversedAt: card === 'reversed' ? later(0.75, 0.25) : null,
      });
      expenses.insert({
        id: `exp_seed_${number}`,
        transactionId: `txn_seed_${number}`,
        userId: owner.id,
        category: category ?? null,
        memo: memo ?? null,
        receiptNote: receiptNote ?? null,
        status,
        submittedAt: submitted ? later(1, 0.3) : null,
        decidedAt: decided ? later(2, 0.6) : null,
        decidedBy: decided ? manager.id : null,
        decisionReason: reason ?? null,
      });
    });
  });
}
