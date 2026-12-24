import { describe, expect, it } from 'vitest';
import { buildModel, emptyForm, exampleForm, parseNumber, parseUnits, todayInMalaysia, type FormState } from '../src/model/model';
import { getTaxTableOrProjection } from '../src/engine';
import { expectRM } from './helpers';

const TODAY = '2026-12-24';
const form = (over: Partial<FormState> = {}): FormState => ({
  ...emptyForm(TODAY),
  allocation: '100,000',
  units: '10,000',
  marketPrice: '4.24',
  salary: '99,000',
  ...over,
});

describe('form model', () => {
  it('asks for inputs and shows no result, price or tax when empty', () => {
    const m = buildModel(emptyForm(TODAY));
    expect(m).toMatchObject({ estimate: null, balance: null, hasIncome: false, errors: {} });
    expect(m.missing).toEqual(['allocation', 'marketPrice', 'units']);
  });

  it('reproduces the methodology example from typed text', () => {
    const m = buildModel(form());
    expect(m.errors).toEqual({});
    expectRM(m.estimate!.netBenefit, 15_225);
    expect(m.hasIncome).toBe(true);
  });

  it('never presents tax without a valid salary', () => {
    expect(buildModel(form({ salary: '' })).hasIncome).toBe(false);
    const bad = buildModel(form({ salary: '99k' }));
    expect(bad.hasIncome).toBe(false);
    expect(bad.errors.salary).toBeDefined();
    expect(buildModel(form({ bonus: 'x' })).hasIncome).toBe(false);
    expect(buildModel(form({ vestingValue: 'x' })).hasIncome).toBe(false);
    expect(buildModel(form({ dayHigh: '4.30' })).errors.dayLow).toBeDefined();
  });

  it('puts engine errors on the right field', () => {
    expect(buildModel(form({ units: '100,001' })).errors.units).toMatch(/up to 100,000/);
    expect(buildModel(form({ marketPrice: '0' })).errors.marketPrice).toBeDefined();
    const past = (date: string, units: string) => ({ exercises: [{ id: 1, date, units }] });
    expect(buildModel(form(past('2023-06-01', '10'))).errors.exercises).toMatch(/more than was/);
    expect(buildModel(form(past('2027-01-01', '10'))).errors.exercises).toMatch(/on or before/);
    expect(buildModel(form(past('2025-01-01', ''))).errors.exercises).toMatch(/both/);
    expect(buildModel(form({ sold: '5' })).errors.sold).toMatch(/exceed/);
    expect(buildModel(form({ exerciseDate: '' })).errors.exerciseDate).toBeDefined();
  });

  it('uses the vesting value and the day high and low', () => {
    const m = buildModel(form({ vestingValue: '3.50', dayHigh: '4.30', dayLow: '4.20' }));
    expectRM(m.estimate!.taxableBenefit.total, 12_100);
    expect(m.warnings).toEqual([]);
  });

  it('shows the position after the planned exercise', () => {
    const m = buildModel(form({ units: '100,000' }));
    expect(m.balanceAfter).toMatchObject({ available: 0, sharesFreeToSell: 60_000, sharesRestricted: 40_000 });
  });

  it('has nothing available before a new grant vests, then projects the tax year', () => {
    const early = buildModel(form({ grantId: 'mcement-2026-12' }));
    expect(early.balance!.available).toBe(0);
    expect(early.warnings).toContain('GRANT_UNVERIFIED');
    const later = buildModel(form({ grantId: 'mcement-2026-12', exerciseDate: '2029-12-18' }));
    expect(later.projectedFrom).toBe(2027);
    expect(later.warnings).toContain('TAX_YEAR_PROJECTED');
    expect(later.estimate!.units).toBe(10_000);
  });

  it('has a valid example', () => {
    const m = buildModel(exampleForm(TODAY));
    expect(m.errors).toEqual({});
    expect(m.estimate).not.toBeNull();
  });
});

describe('parsing', () => {
  it('accepts plain and grouped numbers only', () => {
    expect(parseNumber(' 1,234.50 ', 'salary')).toBe('1234.50');
    expect(parseNumber('', 'salary')).toBeNull();
    for (const bad of ['1,23', '-5', '1e5', '1.2.3', 'RM5']) {
      expect(() => parseNumber(bad, 'salary')).toThrow();
    }
    expect(() => parseUnits('1.5', 'units')).toThrow(/whole/);
  });

  it('uses the Malaysian date and never projects past years', () => {
    expect(todayInMalaysia(new Date('2026-12-31T17:00:00Z'))).toBe('2027-01-01');
    expect(getTaxTableOrProjection(2027).projectedFrom).toBeNull();
    expect(() => getTaxTableOrProjection(2020)).toThrow(/No tax table/);
  });
});
