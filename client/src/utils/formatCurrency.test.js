import assert from 'node:assert/strict';
import test from 'node:test';
import { formatInr, formatNumber } from './formatCurrency.js';

test('formatInr formats valid INR numbers with 2 decimal places and Indian grouping', () => {
  assert.equal(formatInr(0), '₹0.00');
  assert.equal(formatInr(7362), '₹7,362.00');
  assert.equal(formatInr(180000), '₹1,80,000.00');
  assert.equal(formatInr(38666.67), '₹38,666.67');
});

test('formatInr handles invalid or non-finite inputs safely', () => {
  assert.equal(formatInr(null), '₹0.00');
  assert.equal(formatInr(undefined), '₹0.00');
  assert.equal(formatInr(Number.NaN), '₹0.00');
  assert.equal(formatInr(Infinity), '₹0.00');
});

test('formatNumber formats integers with Indian locale separators and guards invalid inputs', () => {
  assert.equal(formatNumber(1170), '1,170');
  assert.equal(formatNumber(1500), '1,500');
  assert.equal(formatNumber(120000), '1,20,000');
  assert.equal(formatNumber('bad'), '0');
  assert.equal(formatNumber(Infinity), '0');
});
