// What the pages and components share for showing things: money, dates and
// categories as text, the employee view's groups, when Submit is allowed and
// the widths of the budget bar. No React and no browser, so Node can test it.

import type { Budget, Expense, ExpenseDetails, User } from './api-client.ts';

/** The category ids, with the words people read. */
export const CATEGORY_LABELS: Record<string, string> = {
  meals: 'Meals',
  travel: 'Travel',
  software: 'Software',
  office_supplies: 'Office supplies',
  client_entertainment: 'Client entertainment',
  other: 'Other',
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * "12000.00" becomes "$12,000.00" and "-12.50" becomes "-$12.50". The amount
 * stays text from the server to the screen, so no floating-point number is made.
 */
export function formatMoney(amount: string): string {
  const negative = amount.startsWith('-');
  const [whole, fraction = '00'] = (negative ? amount.slice(1) : amount).split('.');
  return `${negative ? '-' : ''}$${whole.replace(/\B(?=(\d{3})+$)/g, ',')}.${fraction}`;
}

/**
 * "2027-03-03T14:02:11.000Z" becomes "Mar 3, 14:02 UTC". It is read straight
 * from the text and labelled UTC, because the server counts a charge in the UTC
 * month it was made in. Local time could show "Feb 28" beside a March budget.
 */
export function formatDate(iso: string): string {
  return `${MONTHS[Number(iso.slice(5, 7)) - 1].slice(0, 3)} ${Number(iso.slice(8, 10))}, ${iso.slice(11, 16)} UTC`;
}

/** "2027-03" becomes "March 2027", also read straight from the text. */
export function formatMonth(month: string): string {
  return `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
}

/** "client_entertainment" becomes "Client entertainment". */
export function formatCategory(category: string | null): string {
  return (category && CATEGORY_LABELS[category]) || 'No category';
}

/** The address of a person's view. The person travels in the address as ?user=. */
export function viewHref(user: User): string {
  return user.role === 'manager' ? `/manager?user=${user.id}` : `/employee?user=${user.id}`;
}

export type GroupKey = 'needs_details' | 'rejected' | 'submitted' | 'approved' | 'reversed';

export interface ExpenseGroup {
  key: GroupKey;
  expenses: Expense[];
}

/** The employee view's groups in the order they are shown, with their headings. */
export const GROUP_LABELS: Record<GroupKey, string> = {
  needs_details: 'Needs details',
  rejected: 'Rejected',
  submitted: 'Submitted',
  approved: 'Approved',
  reversed: 'Reversed',
};

/**
 * Sorts expenses into the employee view's groups, always in the same order,
 * newest charge first. A reversed charge can no longer be submitted, so its
 * expense goes in the last group whatever its own status.
 */
export function groupExpenses(expenses: Expense[]): ExpenseGroup[] {
  const newestFirst = [...expenses].sort((a, b) => b.transaction.authorizedAt.localeCompare(a.transaction.authorizedAt));
  const groupOf = (expense: Expense): GroupKey => (expense.transaction.status === 'reversed' ? 'reversed' : expense.status);
  const keys = Object.keys(GROUP_LABELS) as GroupKey[];
  return keys.map((key) => ({ key, expenses: newestFirst.filter((expense) => groupOf(expense) === key) }));
}

/** True once something typed differs from what the expense already holds. */
export function hasChanged(typed: ExpenseDetails, expense: Expense): boolean {
  const same = (text: string, saved: string | null) => text.trim() === (saved ?? '');
  return !(same(typed.category, expense.category) && same(typed.memo, expense.memo) && same(typed.receiptNote, expense.receiptNote));
}

/**
 * Submit needs a category and a memo that is more than spaces. A rejected
 * expense goes back to its manager only after an edit, so Resubmit also waits
 * for a change. The API does not check that. This page does.
 */
export function canSubmit(typed: ExpenseDetails, expense: Expense): boolean {
  const filled = typed.category !== '' && typed.memo.trim() !== '';
  return filled && (expense.status !== 'rejected' || hasChanged(typed, expense));
}

/** "12.50" becomes 1250. Whole cents divide without the rounding surprises of 12.5. */
function toCents(amount: string): number {
  const [whole, fraction = ''] = amount.replace('-', '').split('.');
  const cents = parseInt(whole, 10) * 100 + parseInt(fraction.padEnd(2, '0'), 10);
  return amount.startsWith('-') ? -cents : cents;
}

/**
 * How much of the budget bar spent and pending each fill, as percentages.
 * What is left of the bar is the remaining amount. When nothing remains,
 * spent and pending share the whole bar.
 */
export function barShares(budget: Budget): { spent: number; pending: number } {
  const spent = toCents(budget.spent);
  const pending = toCents(budget.pending);
  const remaining = Math.max(toCents(budget.remaining), 0);
  const whole = spent + pending + remaining || 1;
  return { spent: (spent / whole) * 100, pending: (pending / whole) * 100 };
}
