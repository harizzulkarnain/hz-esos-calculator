import { describe, expect, it } from 'vitest';
import {
  calculateExerciseValue,
  calculateSale,
  compareQuantities,
  estimateForGrant,
  formatRM,
  getTaxTable,
  priceSensitivity,
  resolvePrice,
  toDecimal,
  type GrantScenarioInput,
  type MarketQuote,
} from '../src/engine';
import { example9, expectRM, grant } from './helpers';

const input = (over: Partial<GrantScenarioInput> = {}): GrantScenarioInput => ({
  grant: grant(),
  holding: { allocation: 100_000, exercises: [] },
  exerciseDate: '2026-12-24',
  marketPrice: '4.24',
  income: { annualBasicSalary: 99_000 },
  taxTable: getTaxTable(2026),
  ...over,
});
const withVestingValue = (value: string) =>
  grant({ vesting: [{ exercisableFrom: '2024-01-02', percent: 100, exercisableDateValue: value }] });

describe('exercise value', () => {
  it('handles prices above, equal to and below the exercise price', () => {
    const at = (marketPrice: string) =>
      calculateExerciseValue({ units: 1_000, exercisePrice: '2.29', marketPrice });
    expectRM(at('4.24').grossGain, 1_950);
    expect(at('4.24').returnOnCostPercent!.toFixed(2)).toBe('85.15');
    expectRM(at('2.29').grossGain, 0);
    expectRM(at('2.00').grossGain, -290);
  });

  it('has no floating-point drift', () => {
    const r = calculateExerciseValue({ units: 3, exercisePrice: 0.1, marketPrice: 0.3 });
    expect(r.exerciseCost.toString()).toBe('0.3');
    expect(r.grossGain.toString()).toBe('0.6');
  });

  it('rejects zero, negative or missing prices', () => {
    for (const marketPrice of ['0', '-1', '']) {
      expect(() =>
        calculateExerciseValue({ units: 1, exercisePrice: '2.29', marketPrice }),
      ).toThrow();
    }
  });
});

describe('full estimate', () => {
  it('reproduces the methodology worked example', () => {
    const r = estimateForGrant(input(), 10_000);
    expectRM(r.exerciseCost, 22_900);
    expectRM(r.marketValue, 42_400);
    expectRM(r.grossGain, 19_500);
    expectRM(r.taxableBenefit.total, 19_500);
    expectRM(r.tax.incrementalTax, 4_275);
    expectRM(r.netBenefit, 15_225);
    expectRM(r.cashToExerciseAndHold, 27_175);
    expect(r.warnings).toEqual(['TAX_MAY_BE_OVERSTATED', 'TAX_VALUE_IS_CURRENT_PRICE']);
    expect(r.steps.find((s) => s.label === 'Estimated net benefit')).toEqual({
      label: 'Estimated net benefit',
      formula: 'RM19,500.00 − RM4,275.00',
      result: 'RM15,225.00',
    });
  });

  it('caps the taxable benefit at the exercisable-date value but not the gain', () => {
    const r = estimateForGrant(
      input({ grant: withVestingValue('3.50'), exerciseDateValue: '4.24' }),
      10_000,
    );
    expectRM(r.taxableBenefit.total, 12_100);
    expectRM(r.grossGain, 19_500);
    expectRM(r.tax.incrementalTax, 2_425);
    expect(r.warnings).toEqual([]);
  });

  it('matches LHDN Example 9 across three years of exercises', () => {
    const exercises = [
      { date: '2012-10-31', units: 1_900 },
      { date: '2013-09-30', units: 1_800 },
      { date: '2014-05-10', units: 2_300 },
    ];
    const benefits = ['3.00', '3.80', '4.20'].map((price, i) => {
      const year = 2012 + i;
      return estimateForGrant(
        input({
          grant: example9,
          holding: { allocation: 6_000, exercises: exercises.slice(0, i) },
          exerciseDate: exercises[i]!.date,
          marketPrice: price,
          // Only the benefit is checked, so the current rates are reused for the old year.
          taxTable: { ...getTaxTable(2026), yearOfAssessment: year },
        }),
        exercises[i]!.units,
      ).taxableBenefit.total.toFixed(2);
    });
    expect(benefits).toEqual(['2470.00', '3530.00', '5600.00']);
  });

  it('returns zeros for zero units', () => {
    const r = estimateForGrant(input(), 0);
    for (const v of [r.exerciseCost, r.grossGain, r.tax.incrementalTax, r.netBenefit]) {
      expectRM(v, 0);
    }
    expect(r.returnOnCostPercent).toBeNull();
  });

  it('shows a loss, no tax and a warning below the exercise price', () => {
    const r = estimateForGrant(input({ marketPrice: '2.00' }), 1_000);
    expectRM(r.netBenefit, -290);
    expectRM(r.tax.incrementalTax, 0);
    expect(r.warnings).toContain('BELOW_EXERCISE_PRICE');
  });

  it('refuses more units than are available after earlier exercises', () => {
    const holding = { allocation: 100_000, exercises: [{ date: '2024-02-01', units: 85_000 }] };
    expect(() => estimateForGrant(input({ holding }), 15_001)).toThrow(/up to 15,000/);
    expect(estimateForGrant(input({ holding }), 15_000).units).toBe(15_000);
  });

  it('requires the tax year to match the exercise year', () => {
    expect(() => estimateForGrant(input({ taxTable: getTaxTable(2025) }), 1)).toThrow(/year/);
    const r = estimateForGrant(
      input({ exerciseDate: '2027-01-04', taxTable: getTaxTable(2027) }),
      1,
    );
    expect(r.warnings).toContain('TAX_YEAR_PROVISIONAL');
  });
});

describe('scenarios', () => {
  it('compares quantities side by side', () => {
    const r = compareQuantities(input(), [1_000, 5_000, 10_000, 100_000]);
    expect(r.map((e) => e.exerciseCost.toFixed(2))).toEqual([
      '2290.00',
      '11450.00',
      '22900.00',
      '229000.00',
    ]);
    expect(r.map((e) => e.tax.incrementalTax.toFixed(2))).toEqual([
      '370.50',
      '1852.50',
      '4275.00',
      '48150.00',
    ]);
  });

  it('runs the price sensitivity, with tax capped at the vesting value', () => {
    const r = priceSensitivity(input({ grant: withVestingValue('4.24') }), 10_000);
    expect(r.map((x) => x.changePercent)).toEqual([-10, -5, 0, 5, 10, 20]);
    expect(r.map((x) => x.estimate.marketPrice.toString())).toEqual([
      '3.816',
      '4.028',
      '4.24',
      '4.452',
      '4.664',
      '5.088',
    ]);
    const tax = r.map((x) => x.estimate.tax.incrementalTax.toFixed(2));
    expect(tax).toEqual(['3215.00', '3745.00', '4275.00', '4275.00', '4275.00', '4275.00']);
    expectRM(r[5]!.estimate.netBenefit, 23_705);
  });

  it('works out net cash from a sale', () => {
    const estimate = estimateForGrant(input(), 10_000);
    const all = calculateSale({ unitsSold: 10_000, salePrice: '4.24', sellingCosts: 100, estimate });
    expectRM(all.proceeds, 42_300);
    expectRM(all.netCash, 15_125);
    expectRM(calculateSale({ unitsSold: 0, salePrice: '4.24', estimate }).netCash, -27_175);
    expect(() => calculateSale({ unitsSold: 10_001, salePrice: 4, estimate })).toThrow(/exceed/);
  });
});

describe('market price override', () => {
  const quote: MarketQuote = {
    counter: 'MCEMENT',
    price: '4.24',
    asOf: '2026-12-21T17:00:00+08:00',
    type: 'end-of-day',
    source: 'test',
  };
  it('keeps the original beside the override', () => {
    const r = resolvePrice(quote, '4.50')!;
    expect(r.price.toString()).toBe('4.5');
    expect(r).toMatchObject({ overridden: true, original: quote });
  });
  it('uses the quote without an override, and never invents a price', () => {
    expect(resolvePrice(quote, null)).toMatchObject({ overridden: false });
    expect(resolvePrice(null, null)).toBeNull();
    expect(() => resolvePrice(quote, '0')).toThrow();
  });
});

describe('RM formatting', () => {
  it.each([
    ['1234567.885', 'RM1,234,567.89'],
    ['-290', '-RM290.00'],
    ['-0.001', 'RM0.00'],
    ['999.995', 'RM1,000.00'],
  ])('%s becomes %s', (raw, text) => {
    expect(formatRM(toDecimal(raw, 'x'))).toBe(text);
  });
});
