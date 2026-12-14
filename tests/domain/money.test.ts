// Money crosses the wire as a two-decimal string and lives inside as cents.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatAmount, parseAmount } from '../../lib/domain/money.ts';

// Feature: set-up
describe('money', () => {
  it('reads a plain positive amount as cents, gives null for anything else, and writes cents back with two decimals', () => {
    assert.equal(parseAmount('12.50'), 1250);
    assert.equal(parseAmount('12.5'), 1250);
    assert.equal(parseAmount('7'), 700);
    assert.equal(parseAmount('0.05'), 5);

    assert.equal(parseAmount('0.00'), null, 'zero is not an amount');
    assert.equal(parseAmount('abc'), null);
    assert.equal(parseAmount('-5.00'), null, 'a negative amount');
    assert.equal(parseAmount('12.345'), null, 'more than two decimals');
    assert.equal(parseAmount('1,000.00'), null, 'a thousands separator');
    assert.equal(parseAmount(''), null);
    assert.equal(parseAmount(12.5), null, 'a number, where the wire format is a string');

    assert.equal(formatAmount(1250), '12.50');
    assert.equal(formatAmount(5), '0.05');
    assert.equal(formatAmount(0), '0.00');
    assert.equal(formatAmount(1200000), '12000.00');
    assert.equal(formatAmount(-1250), '-12.50', 'a total can be below zero');
  });
});
