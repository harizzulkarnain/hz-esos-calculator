import { describe, expect, it } from 'vitest';
import {
  addMonths,
  assertDate,
  calculateBalance,
  exercisePriceOn,
  planExercise,
  validateGrant,
} from '../src/engine';
import { PUBLISHED_GRANTS } from '../src/data/grants';
import { example9, grant } from './helpers';

const mcement = PUBLISHED_GRANTS.find((g) => g.id === 'mcement-2023-01')!;
const bal = (asOf: string, exercises: { date: string; units: number }[] = [], more = {}) =>
  calculateBalance(mcement, { allocation: 100_000, exercises, ...more }, asOf);

describe('published grants', () => {
  it.each(PUBLISHED_GRANTS)('$id has valid terms', (g) => {
    expect(() => validateGrant(g)).not.toThrow();
  });

  it('keeps the history of an adjusted exercise price', () => {
    const ytl = PUBLISHED_GRANTS.find((g) => g.id === 'ytl-2024-12')!;
    expect(exercisePriceOn(ytl, '2025-01-01').toString()).toBe('2.29');
    expect(exercisePriceOn(ytl, '2026-12-24').toString()).toBe('2.12');
    expect(() => exercisePriceOn(ytl, '2024-01-01')).toThrow(/No exercise price/);
  });
});

describe('MCEMENT 2023 grant with a 100,000 allocation', () => {
  it('has nothing available the day before vesting and everything on the day', () => {
    expect(bal('2024-01-01')).toMatchObject({ vested: 0, available: 0, unvested: 100_000 });
    expect(bal('2024-01-01').upcoming).toEqual([
      { date: '2024-01-02', type: 'vesting', units: 100_000 },
    ]);
    expect(bal('2024-01-02')).toMatchObject({ vested: 100_000, available: 100_000, unvested: 0 });
  });

  it.each([
    ['2024-12-31', 20_000],
    ['2025-01-01', 40_000],
    ['2026-12-31', 60_000],
    ['2027-01-01', 80_000],
    ['2028-01-01', 100_000],
  ])('on %s, %i shares are free to sell if all were exercised', (date, free) => {
    const b = bal(date, [{ date: '2024-02-01', units: 100_000 }]);
    expect(b.sharesFreeToSell).toBe(free);
    expect(b.sharesRestricted).toBe(100_000 - free);
  });

  it('applies the released percentage to the allocation and deducts shares sold', () => {
    const b = bal('2026-12-24', [{ date: '2024-02-01', units: 85_000 }], {
      disposals: [{ date: '2025-02-01', units: 30_000 }],
    });
    expect(b).toMatchObject({
      exercised: 85_000,
      available: 15_000,
      sharesHeld: 55_000,
      sharesFreeToSell: 30_000,
      sharesRestricted: 25_000,
    });
    expect(b.upcoming).toEqual([
      { date: '2027-01-01', type: 'moratorium', units: 20_000 },
      { date: '2028-01-01', type: 'moratorium', units: 5_000 },
    ]);
  });

  it('can be exercised on the expiry date and lapses the day after', () => {
    const exercises = [{ date: '2024-02-01', units: 60_000 }];
    expect(bal('2032-03-29', exercises)).toMatchObject({ available: 40_000, expired: 0 });
    expect(bal('2032-03-30', exercises)).toMatchObject({ available: 0, expired: 40_000 });
  });
});

describe('partially vested grants', () => {
  const holding = {
    allocation: 6_000,
    exercises: [
      { date: '2012-10-31', units: 1_900 },
      { date: '2013-09-30', units: 1_800 },
    ],
  };

  it('splits into whole units and tracks each tranche', () => {
    const b = calculateBalance(example9, holding, '2013-12-31');
    expect(b.tranches.map((t) => t.granted)).toEqual([2_000, 2_000, 2_000]);
    expect(b.tranches.map((t) => t.exercised)).toEqual([2_000, 1_700, 0]);
    expect(b).toMatchObject({ vested: 4_000, exercised: 3_700, available: 300, unvested: 2_000 });
  });

  it('gives the last tranche any rounding remainder', () => {
    const b = calculateBalance(example9, { allocation: 100, exercises: [] }, '2012-01-02');
    expect(b.tranches.map((t) => t.granted)).toEqual([33, 33, 34]);
  });

  it('ignores exercises dated after the as-of date', () => {
    expect(calculateBalance(example9, holding, '2012-12-31').exercised).toBe(1_900);
  });

  it('takes forfeited options from the newest tranche first', () => {
    const b = calculateBalance(
      example9,
      { allocation: 6_000, exercises: [], forfeited: 2_500 },
      '2013-06-01',
    );
    expect(b.tranches.map((t) => t.outstanding)).toEqual([2_000, 1_500, 0]);
    expect(b).toMatchObject({ vested: 3_500, available: 3_500, unvested: 0 });
  });

  it('rejects a history that could not have happened', () => {
    expect(() =>
      calculateBalance(
        example9,
        { allocation: 6_000, exercises: [{ date: '2012-06-01', units: 2_001 }] },
        '2014-06-01',
      ),
    ).toThrow(/1 units more than was available/);
    expect(() =>
      calculateBalance(
        example9,
        { ...holding, disposals: [{ date: '2012-11-01', units: 1_901 }] },
        '2014-06-01',
      ),
    ).toThrow(/exceed shares exercised/);
  });
});

describe('one-year restriction after exercise', () => {
  const g = grant({ moratorium: { kind: 'months-after-exercise', months: 12 } });
  const holding = {
    allocation: 1_000,
    exercises: [
      { date: '2024-02-29', units: 100 },
      { date: '2024-06-01', units: 200 },
    ],
  };
  it('releases each exercise separately', () => {
    expect(calculateBalance(g, holding, '2025-02-27').sharesFreeToSell).toBe(0);
    expect(calculateBalance(g, holding, '2025-02-28').sharesFreeToSell).toBe(100);
    expect(calculateBalance(g, holding, '2025-02-28').upcoming).toEqual([
      { date: '2025-06-01', type: 'moratorium', units: 200 },
    ]);
  });
});

describe('quantity limit', () => {
  it('blocks more than the available balance unless an administrator allows it', () => {
    const b = bal('2026-12-24', [{ date: '2024-02-01', units: 85_000 }]);
    expect(() => planExercise(mcement, b, 15_001)).toThrow(/up to 15,000 options/);
    expect(planExercise(mcement, b, 15_000).exceedsAvailable).toBe(false);
    const r = planExercise({ ...mcement, allowExceedAvailable: true }, b, 15_001);
    expect(r.exceedsAvailable).toBe(true);
    expect(r.lots.reduce((s, l) => s + l.units, 0)).toBe(15_001);
  });

  it('never allows expired options, even with the exception', () => {
    const g = { ...mcement, allowExceedAvailable: true };
    expect(() => planExercise(g, bal('2032-03-30'), 1)).toThrow(/expired/);
  });

  it.each([-1, 1.5, NaN, Infinity])('rejects %s units', (units) => {
    expect(() => planExercise(mcement, bal('2026-12-24'), units)).toThrow(/whole number/);
  });
});

describe('grant validation and dates', () => {
  it('rejects bad terms', () => {
    const tranche = { exercisableFrom: '2024-01-02', percent: 90, exercisableDateValue: null };
    expect(() => validateGrant(grant({ vesting: [tranche] }))).toThrow(/not 100%/);
    expect(() => validateGrant(grant({ expiryDate: '2022-01-01' }))).toThrow(/Expiry/);
    expect(() =>
      validateGrant(
        grant({ moratorium: { kind: 'schedule', steps: [{ from: '2024-01-02', releasedPercent: 20 }] } }),
      ),
    ).toThrow(/release 100%/);
  });

  it('checks calendar dates and clamps month ends', () => {
    expect(() => assertDate('2026-02-30', 'd')).toThrow();
    expect(() => assertDate('24/12/2026', 'd')).toThrow();
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
    expect(addMonths('2026-12-31', 2)).toBe('2027-02-28');
  });
});
