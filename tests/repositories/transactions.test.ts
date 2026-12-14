// The transactions repository: storing card transactions and listing them
// newest first. Marking one cleared or reversed is tested through the
// card-event service, which is the only caller of those two updates.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Transaction } from '../../lib/domain/types.ts';
import { createTestCompany } from '../helpers.ts';

const coffee: Transaction = {
  id: 'txn_coffee', userId: 'usr_tobias_reed', merchant: 'HARBOR ST COFFEE #4',
  amountCents: 1250, currency: 'USD', status: 'authorized',
  authorizedAt: '2027-03-02T09:15:00.000Z', clearedAt: null, reversedAt: null,
};

// Feature: set-up
describe('transactions repository', () => {
  it('stores card transactions, finds one by id, and lists them newest first for everyone or for one person', () => {
    const { transactions } = createTestCompany();
    transactions.insert(coffee);
    transactions.insert({ ...coffee, id: 'txn_taxi', merchant: 'Tidewater Taxi', authorizedAt: '2027-03-03T18:40:00.000Z' });
    transactions.insert({ ...coffee, id: 'txn_paper', userId: 'usr_abel_quist', merchant: 'QUILL AND LEDGER STATIONERS', authorizedAt: '2027-03-01T11:00:00.000Z' });

    assert.deepEqual(transactions.findById('txn_coffee'), coffee, 'a transaction is read back exactly as it was stored');
    assert.equal(transactions.findById('txn_missing'), null, 'an unknown id gives null');

    assert.deepEqual(transactions.list().map((tx) => tx.id), ['txn_taxi', 'txn_coffee', 'txn_paper']);
    assert.deepEqual(transactions.list({ userId: 'usr_tobias_reed' }).map((tx) => tx.id), ['txn_taxi', 'txn_coffee']);
    assert.deepEqual(transactions.list({ userId: 'usr_abel_quist' }).map((tx) => tx.id), ['txn_paper']);
  });
});
