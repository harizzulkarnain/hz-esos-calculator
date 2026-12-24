import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TAX_TABLES,
  calculateTaxableBenefit,
  computeIncomeTax,
  estimateIncrementalTax,
  getTaxTable,
  listedMarketValue,
  validateTaxTable,
} from '../src/engine';
import { expectRM } from './helpers';

const benefit = (
  units: number,
  price: string,
  onExercise: string,
  onExercisable: string | null,
) =>
  calculateTaxableBenefit({
    lots: [{ units, exercisableDateValue: onExercisable }],
    exercisePrice: price,
    exerciseDateValue: onExercise,
  });

describe('taxable benefit: LHDN Public Ruling 11/2012 examples', () => {
  it.each([
    ['Example 2', 1000, '3.00', '8.00', '5.00', 2000],
    ['Example 6', 1000, '1.00', '1.25', '1.25', 250],
    ['Example 7', 1000, '1.45', '1.95', '1.85', 400],
    ['Example 18, 2012', 28000, '3.30', '4.20', '4.20', 25200],
    ['Example 18, 2013', 28000, '3.30', '5.10', '5.10', 50400],
  ] as const)('%s', (_n, units, price, exercise, exercisable, expected) => {
    expectRM(benefit(units, price, exercise, exercisable).total, expected);
  });

  it('uses the average of the day high and low', () => {
    expect(listedMarketValue('4.27', '4.20').toString()).toBe('4.235');
    expect(() => listedMarketValue('4.20', '4.27')).toThrow(/below the day low/);
  });

  it('uses the exercise-date value when the price fell after vesting', () => {
    const r = benefit(100, '2.29', '3.00', '4.00');
    expectRM(r.total, 71);
    expect(r.lots[0]!.basis).toBe('exercise-date');
  });

  it('is nil, not negative, below the exercise price on either date', () => {
    expectRM(benefit(100, '2.29', '2.00', '4.00').total, 0);
    expectRM(benefit(100, '2.29', '4.00', '2.00').total, 0);
  });

  it('flags a missing exercisable-date value only when there is a benefit', () => {
    expect(benefit(100, '2.29', '4.00', null).mayBeOverstated).toBe(true);
    expect(benefit(100, '2.29', '2.00', null).mayBeOverstated).toBe(false);
    expect(benefit(100, '2.29', '4.00', '3.00').mayBeOverstated).toBe(false);
  });
});

describe('income tax tables', () => {
  // Cumulative tax published by LHDN (tax rate page for 2023-2025, PCB specification for 2026).
  const published: [number, number][] = [
    [50_000, 1_500],
    [70_000, 3_700],
    [100_000, 9_400],
    [400_000, 84_400],
    [600_000, 136_400],
    [2_000_000, 528_400],
  ];
  it.each([2023, 2024, 2025, 2026])('YA %i matches the LHDN cumulative tax', (ya) => {
    for (const [income, tax] of published) {
      expectRM(computeIncomeTax(income, getTaxTable(ya)).tax, tax);
    }
    expectRM(computeIncomeTax(20_000, getTaxTable(ya)).taxBeforeRebate, 150);
    expectRM(computeIncomeTax(35_000, getTaxTable(ya)).taxBeforeRebate, 600);
  });

  it('matches the LHDN PCB 2026 worked figure for chargeable income of RM47,000', () => {
    expectRM(computeIncomeTax(47_000, getTaxTable(2026)).tax, 1_320);
  });

  it('YA 2027 is provisional, with a new RM150,000 band and 30% above RM1 million', () => {
    const t = getTaxTable(2027);
    expect(t.status).toBe('provisional');
    for (const [income, tax] of [
      [100_000, 9_100],
      [150_000, 21_100],
      [400_000, 83_600],
      [600_000, 135_600],
      [1_000_000, 247_600],
      [1_100_000, 277_600],
    ] as const) {
      expectRM(computeIncomeTax(income, t).tax, tax);
    }
  });

  it('applies the RM400 rebate up to RM35,000 and never below zero tax', () => {
    const t = getTaxTable(2026);
    expectRM(computeIncomeTax(35_000, t).tax, 200);
    expectRM(computeIncomeTax('35000.01', t).tax, 600);
    expectRM(computeIncomeTax(20_000, t).tax, 0);
    expectRM(computeIncomeTax(35_000, t, { spouseRebate: true }).tax, 0);
    expectRM(computeIncomeTax(0, t).tax, 0);
  });

  it('bands always add up to the income, and tax never falls as income rises above the rebate', () => {
    for (const t of DEFAULT_TAX_TABLES) {
      let last = computeIncomeTax(35_001, t).tax;
      for (let income = 35_001; income < 2_600_000; income += 7_919) {
        const r = computeIncomeTax(income, t);
        const sum = r.bands.reduce((s, b) => s.plus(b.taxedAmount), r.tax.times(0));
        expect(sum.eq(income)).toBe(true);
        expect(r.tax.gte(last)).toBe(true);
        last = r.tax;
      }
    }
  });

  it('rejects unknown years, invalid tables and invalid income', () => {
    expect(() => getTaxTable(1999)).toThrow(/No tax table/);
    const t = getTaxTable(2026);
    expect(() => validateTaxTable({ ...t, bands: t.bands.slice(0, 3) })).toThrow(/last band/);
    expect(() =>
      validateTaxTable({
        ...t,
        bands: [
          { upTo: 10, ratePercent: 1 },
          { upTo: 5, ratePercent: 2 },
          { upTo: null, ratePercent: 3 },
        ],
      }),
    ).toThrow(/increase/);
    expect(() => computeIncomeTax(-1, t)).toThrow(/negative/);
    expect(() => computeIncomeTax('abc', t)).toThrow(/number/);
    expect(() => computeIncomeTax(NaN, t)).toThrow(/finite/);
  });
});

describe('incremental tax', () => {
  const t = getTaxTable(2026);

  it('spreads the benefit across two bands (methodology example)', () => {
    const r = estimateIncrementalTax({ annualBasicSalary: 99_000 }, 19_500, t);
    expectRM(r.withoutEsos.tax, 7_500);
    expectRM(r.withEsos.tax, 11_775);
    expectRM(r.incrementalTax, 4_275);
    expect(r.effectiveRatePercent!.toFixed(2)).toBe('21.92');
  });

  it('adds every income item and annualises allowances', () => {
    const r = estimateIncrementalTax(
      {
        annualBasicSalary: 60_000,
        monthlyAllowances: 500,
        annualBonus: 10_000,
        otherEmploymentIncome: 4_000,
        otherReliefs: 11_000,
        taxAlreadyPaid: 5_000,
      },
      0,
      t,
    );
    expectRM(r.employmentIncome, 80_000);
    expectRM(r.totalReliefs, 20_000);
    expectRM(r.withoutEsos.chargeableIncome, 60_000);
    expectRM(r.withEsos.tax, 2_600);
    expectRM(r.incrementalTax, 0);
    expect(r.effectiveRatePercent).toBeNull();
    expectRM(r.balanceOfTax, -2_400);
  });

  it('includes the rebate lost when ESOS pushes income over RM35,000', () => {
    const r = estimateIncrementalTax({ annualBasicSalary: 44_000 }, 1_000, t);
    expectRM(r.incrementalTax, 460);
  });

  it('uses unused reliefs before taxing the benefit', () => {
    const r = estimateIncrementalTax({ annualBasicSalary: 0 }, 14_000, t);
    expectRM(r.withEsos.chargeableIncome, 5_000);
    expectRM(r.incrementalTax, 0);
  });

  it('gives different results for different assessment years', () => {
    const profile = { annualBasicSalary: 120_000 };
    const y26 = estimateIncrementalTax(profile, 20_000, getTaxTable(2026));
    const y27 = estimateIncrementalTax(profile, 20_000, getTaxTable(2027));
    expectRM(y26.incrementalTax, 5_000);
    expectRM(y27.incrementalTax, 4_800);
  });
});
