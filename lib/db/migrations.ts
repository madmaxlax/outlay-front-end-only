// The schema, one entry per migration, applied in order by migrate().
// Kept as text in a module so the browser bundle carries it.

export interface Migration { name: string; sql: string }

export const MIGRATIONS: Migration[] = [
  {
    name: '001_init.sql',
    sql: `
-- Outlay schema. Five tables; money is whole cents; times are ISO-8601 UTC text.

CREATE TABLE teams (
  id                   TEXT PRIMARY KEY,
  name                 TEXT NOT NULL,
  monthly_budget_cents INTEGER NOT NULL CHECK (monthly_budget_cents >= 0)
);

CREATE TABLE users (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  role       TEXT NOT NULL CHECK (role IN ('employee', 'manager')),
  team_id    TEXT NOT NULL REFERENCES teams (id),
  card_last4 TEXT UNIQUE
);

-- One row per card transaction, as reported by the card feed.
-- merchant is the feed's raw text: there is no merchant id.
CREATE TABLE transactions (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users (id),
  merchant      TEXT NOT NULL,
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  currency      TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('authorized', 'cleared', 'reversed')),
  authorized_at TEXT NOT NULL,
  cleared_at    TEXT,
  reversed_at   TEXT
);

CREATE INDEX transactions_user ON transactions (user_id, authorized_at);

-- One expense per transaction. The employee adds details; a manager decides.
CREATE TABLE expenses (
  id              TEXT PRIMARY KEY,
  transaction_id  TEXT NOT NULL UNIQUE REFERENCES transactions (id),
  user_id         TEXT NOT NULL REFERENCES users (id),
  category        TEXT,
  memo            TEXT,
  receipt_note    TEXT,
  status          TEXT NOT NULL CHECK (status IN ('needs_details', 'submitted', 'approved', 'rejected')),
  submitted_at    TEXT,
  decided_at      TEXT,
  decided_by      TEXT REFERENCES users (id),
  decision_reason TEXT
);

CREATE INDEX expenses_user ON expenses (user_id, status);

-- Every card event received, kept with what the app did about it.
CREATE TABLE webhook_events (
  id          TEXT PRIMARY KEY,
  type        TEXT NOT NULL,
  received_at TEXT NOT NULL,
  payload     TEXT NOT NULL,
  outcome     TEXT NOT NULL
);
`,
  },
];
