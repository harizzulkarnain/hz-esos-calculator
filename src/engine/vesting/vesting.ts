import { Decimal, ValidationError, positive, wholeUnits } from '../decimal';
import { addMonths, assertDate, type IsoDate } from '../dates';
import type { BenefitLot } from '../tax-my/esos-benefit';
import type { GrantTerms, Holding } from './types';

const fail = (field: string, message: string): never => {
  throw new ValidationError(field, message);
};

/** Whole units for a cumulative percentage, rounded down so nothing is released early. */
const portion = (allocation: number, percent: Decimal): number =>
  percent.times(allocation).div(100).floor().toNumber();

function assertAscending(dates: readonly IsoDate[], field: string): void {
  dates.forEach((date, i) => {
    assertDate(date, field);
    if (i > 0 && date <= dates[i - 1]!) fail(field, `${field}: dates must be in increasing order.`);
  });
}

export function validateGrant(grant: GrantTerms): void {
  assertDate(grant.grantDate, 'grantDate');
  assertDate(grant.expiryDate, 'expiryDate');
  if (grant.expiryDate <= grant.grantDate) fail('expiryDate', 'Expiry must be after the grant date.');

  if (grant.exercisePrices.length === 0) fail('exercisePrices', 'An exercise price is required.');
  assertAscending(grant.exercisePrices.map((p) => p.from), 'exercisePrices');
  grant.exercisePrices.forEach((p) => positive(p.price, 'exercisePrice'));

  assertAscending(grant.vesting.map((t) => t.exercisableFrom), 'vesting');
  const total = grant.vesting.reduce((sum, t) => {
    if (!(t.percent > 0)) fail('vesting', 'Each vesting tranche must be above 0%.');
    if (t.exercisableFrom < grant.grantDate || t.exercisableFrom > grant.expiryDate) {
      fail('vesting', 'Vesting dates must fall between the grant and expiry dates.');
    }
    return sum.plus(t.percent);
  }, new Decimal(0));
  if (!total.eq(100)) fail('vesting', `Vesting tranches add up to ${total}%, not 100%.`);

  const { moratorium } = grant;
  if (moratorium.kind === 'schedule') {
    assertAscending(moratorium.steps.map((s) => s.from), 'moratorium');
    let previous = -1;
    for (const { releasedPercent } of moratorium.steps) {
      if (!(releasedPercent > previous && releasedPercent >= 0 && releasedPercent <= 100)) {
        fail('moratorium', 'Released percentages must increase and stay within 0 to 100.');
      }
      previous = releasedPercent;
    }
    if (previous !== 100) fail('moratorium', 'The last moratorium step must release 100%.');
  } else if (moratorium.kind === 'months-after-exercise') {
    wholeUnits(moratorium.months, 'moratorium.months');
  }
}

export function exercisePriceOn(grant: GrantTerms, date: IsoDate): Decimal {
  assertDate(date, 'date');
  const entry = grant.exercisePrices.filter((p) => p.from <= date).at(-1);
  if (!entry) throw new ValidationError('exercisePrice', `No exercise price applies on ${date}.`);
  return positive(entry.price, 'exercisePrice');
}

export interface TrancheBalance {
  exercisableFrom: IsoDate;
  exercisableDateValue: GrantTerms['vesting'][number]['exercisableDateValue'];
  granted: number;
  forfeited: number;
  exercised: number;
  /** Neither exercised nor forfeited, whether or not vested or expired. */
  outstanding: number;
  vested: boolean;
}

export interface UpcomingRelease {
  date: IsoDate;
  type: 'vesting' | 'moratorium';
  units: number;
}

export interface GrantBalance {
  asOf: IsoDate;
  granted: number;
  /** Net of forfeited options. */
  vested: number;
  unvested: number;
  forfeited: number;
  exercised: number;
  /** Can be exercised on the as-of date. */
  available: number;
  /** Outstanding options lost because the expiry date has passed. */
  expired: number;
  sharesHeld: number;
  sharesFreeToSell: number;
  sharesRestricted: number;
  tranches: TrancheBalance[];
  upcoming: UpcomingRelease[];
}

function splitIntoTranches(grant: GrantTerms, allocation: number): number[] {
  let cumulative = new Decimal(0);
  let previous = 0;
  return grant.vesting.map((t) => {
    cumulative = cumulative.plus(t.percent);
    const upTo = portion(allocation, cumulative);
    const units = upTo - previous;
    previous = upTo;
    return units;
  });
}

const sumUnits = (events: readonly { units: number }[]) => events.reduce((s, e) => s + e.units, 0);

function eventsUpTo(
  events: readonly { date: IsoDate; units: number }[],
  asOf: IsoDate,
  field: string,
) {
  events.forEach((e) => {
    assertDate(e.date, field);
    wholeUnits(e.units, field);
  });
  return events.filter((e) => e.date <= asOf).sort((a, b) => a.date.localeCompare(b.date));
}

/** Shares released from the moratorium on a date, before deducting shares already sold. */
function releasedShares(
  grant: GrantTerms,
  allocation: number,
  exercises: readonly { date: IsoDate; units: number }[],
  on: IsoDate,
): number {
  const exercised = sumUnits(exercises);
  const { moratorium } = grant;
  switch (moratorium.kind) {
    case 'none':
      return exercised;
    case 'schedule': {
      // Percentages apply to the whole allocation, not to the shares exercised so far.
      const step = moratorium.steps.filter((s) => s.from <= on).at(-1);
      const cap = step ? portion(allocation, new Decimal(step.releasedPercent)) : 0;
      return Math.min(exercised, cap);
    }
    case 'months-after-exercise':
      return sumUnits(exercises.filter((e) => addMonths(e.date, moratorium.months) <= on));
  }
}

export function calculateBalance(grant: GrantTerms, holding: Holding, asOf: IsoDate): GrantBalance {
  validateGrant(grant);
  assertDate(asOf, 'asOf');
  const allocation = wholeUnits(holding.allocation, 'allocation');
  const forfeited = wholeUnits(holding.forfeited ?? 0, 'forfeited');
  if (forfeited > allocation) fail('forfeited', 'Forfeited options exceed the allocation.');

  const tranches: TrancheBalance[] = splitIntoTranches(grant, allocation).map((granted, i) => {
    const { exercisableFrom, exercisableDateValue } = grant.vesting[i]!;
    return {
      exercisableFrom,
      exercisableDateValue,
      granted,
      forfeited: 0,
      exercised: 0,
      outstanding: granted,
      vested: exercisableFrom <= asOf,
    };
  });

  let toForfeit = forfeited;
  for (const t of [...tranches].reverse()) {
    t.forfeited = Math.min(toForfeit, t.outstanding);
    t.outstanding -= t.forfeited;
    toForfeit -= t.forfeited;
  }

  // Oldest tranche first, as in PR 11/2012 Example 9.
  const exercises = eventsUpTo(holding.exercises, asOf, 'exercises');
  for (const e of exercises) {
    if (e.date > grant.expiryDate) fail('exercises', `The exercise on ${e.date} is after expiry.`);
    let remaining = e.units;
    for (const t of tranches) {
      if (t.exercisableFrom > e.date) break;
      const used = Math.min(remaining, t.outstanding);
      t.exercised += used;
      t.outstanding -= used;
      remaining -= used;
    }
    if (remaining > 0) {
      fail('exercises', `The exercise on ${e.date} is ${remaining} units more than was available.`);
    }
  }

  const exercised = sumUnits(exercises);
  const disposals = eventsUpTo(holding.disposals ?? [], asOf, 'disposals');
  let sold = 0;
  for (const d of disposals) {
    sold += d.units;
    const held = sumUnits(exercises.filter((e) => e.date <= d.date));
    if (sold > held) fail('disposals', `Shares sold by ${d.date} exceed shares exercised.`);
  }
  const freeOn = (on: IsoDate) =>
    Math.max(0, releasedShares(grant, allocation, exercises, on) - sold);

  const isExpired = asOf > grant.expiryDate;
  const outstandingVested = sumUnits(
    tranches.filter((t) => t.vested).map((t) => ({ units: t.outstanding })),
  );
  const outstandingAll = tranches.reduce((s, t) => s + t.outstanding, 0);
  const sharesHeld = exercised - sold;
  const sharesFreeToSell = freeOn(asOf);

  const upcoming: UpcomingRelease[] = [];
  if (!isExpired) {
    for (const t of tranches) {
      if (!t.vested && t.outstanding > 0) {
        upcoming.push({ date: t.exercisableFrom, type: 'vesting', units: t.outstanding });
      }
    }
  }
  const { moratorium } = grant;
  const releaseDates =
    moratorium.kind === 'schedule'
      ? moratorium.steps.map((s) => s.from)
      : moratorium.kind === 'months-after-exercise'
        ? exercises.map((e) => addMonths(e.date, moratorium.months))
        : [];
  let previousFree = sharesFreeToSell;
  for (const date of [...new Set(releaseDates)].sort().filter((d) => d > asOf)) {
    const free = freeOn(date);
    if (free > previousFree) {
      upcoming.push({ date, type: 'moratorium', units: free - previousFree });
      previousFree = free;
    }
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date));

  return {
    asOf,
    granted: allocation,
    vested: tranches.reduce((s, t) => s + (t.vested ? t.granted - t.forfeited : 0), 0),
    unvested: isExpired ? 0 : outstandingAll - outstandingVested,
    forfeited,
    exercised,
    available: isExpired ? 0 : outstandingVested,
    expired: isExpired ? outstandingAll : 0,
    sharesHeld,
    sharesFreeToSell,
    sharesRestricted: sharesHeld - sharesFreeToSell,
    tranches,
    upcoming,
  };
}

/** Checks a proposed quantity and splits it, oldest tranche first, for the tax valuation. */
export function planExercise(
  grant: GrantTerms,
  balance: GrantBalance,
  units: number,
): { lots: BenefitLot[]; exceedsAvailable: boolean } {
  wholeUnits(units, 'units');
  // The administrator exception covers the quantity, never an expired option.
  if (units > 0 && balance.asOf > grant.expiryDate) {
    fail('units', `These options expired on ${grant.expiryDate}.`);
  }
  const exceedsAvailable = units > balance.available;
  if (exceedsAvailable && !grant.allowExceedAvailable) {
    fail(
      'units',
      `You can exercise up to ${balance.available} units on ${balance.asOf}; ${units} were entered.`,
    );
  }
  const lots: BenefitLot[] = [];
  let remaining = units;
  if (balance.available > 0) {
    for (const t of balance.tranches) {
      const used = t.vested ? Math.min(remaining, t.outstanding) : 0;
      if (used > 0) lots.push({ units: used, exercisableDateValue: t.exercisableDateValue });
      remaining -= used;
    }
  }
  if (remaining > 0) lots.push({ units: remaining, exercisableDateValue: null });
  return { lots, exceedsAvailable };
}
