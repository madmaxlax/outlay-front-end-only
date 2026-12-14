// The life of an expense, as a table of allowed moves.
//
//   needs_details -> submitted -> approved   (final)
//                        |
//                        v
//                    rejected -> submitted   (after an edit)

export const EXPENSE_STATUSES = ['needs_details', 'submitted', 'approved', 'rejected'] as const;

export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

const ALLOWED_MOVES: Record<ExpenseStatus, readonly ExpenseStatus[]> = {
  needs_details: ['submitted'],
  submitted: ['approved', 'rejected'],
  rejected: ['submitted'],
  approved: [],
};

export function isExpenseStatus(value: unknown): value is ExpenseStatus {
  return typeof value === 'string' && (EXPENSE_STATUSES as readonly string[]).includes(value);
}

export function canMove(from: ExpenseStatus, to: ExpenseStatus): boolean {
  return ALLOWED_MOVES[from].includes(to);
}

/** Details (category, memo, receipt note) can change only before a decision or after a rejection. */
export function isEditable(status: ExpenseStatus): boolean {
  return status === 'needs_details' || status === 'rejected';
}
