// The fixed list of expense categories. An employee picks one by hand:
// nothing in the app guesses a category from the merchant text.

export const CATEGORIES = [
  'meals',
  'travel',
  'software',
  'office_supplies',
  'client_entertainment',
  'other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}
