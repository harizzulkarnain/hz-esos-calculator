import { expect } from 'vitest';
import type { Decimal, GrantTerms } from '../src/engine';

export const expectRM = (actual: Decimal, expected: string | number) =>
  expect(actual.toFixed(2)).toBe(Number(expected).toFixed(2));

export const grant = (over: Partial<GrantTerms> = {}): GrantTerms => ({
  id: 'test',
  counter: 'TEST',
  grantDate: '2023-01-31',
  expiryDate: '2032-03-29',
  exercisePrices: [{ from: '2023-01-31', price: '2.29' }],
  vesting: [{ exercisableFrom: '2024-01-02', percent: 100, exercisableDateValue: null }],
  moratorium: { kind: 'none' },
  ...over,
});

/** LHDN PR 11/2012 Example 9: three yearly tranches of 2,000 units at RM1.50. */
export const example9 = grant({
  grantDate: '2012-01-02',
  expiryDate: '2014-12-31',
  exercisePrices: [{ from: '2012-01-02', price: '1.50' }],
  vesting: [
    { exercisableFrom: '2012-01-02', percent: 33.34, exercisableDateValue: '2.80' },
    { exercisableFrom: '2013-01-02', percent: 33.33, exercisableDateValue: '3.50' },
    { exercisableFrom: '2014-01-02', percent: 33.33, exercisableDateValue: '4.00' },
  ],
});
