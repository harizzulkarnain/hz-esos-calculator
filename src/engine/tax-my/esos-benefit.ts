import { Decimal, ZERO, nonNegative, positive, wholeUnits, type Numeric } from '../decimal';

/** Units that share one exercisable date, and therefore one exercisable-date value. */
export interface BenefitLot {
  units: number;
  /** Market value per share on the date the units became exercisable; null if unknown. */
  exercisableDateValue: Numeric | null;
}

export interface BenefitLotResult {
  units: number;
  valuePerShare: Decimal;
  basis: 'exercisable-date' | 'exercise-date' | 'exercise-date-only';
  benefit: Decimal;
}

export interface TaxableBenefitResult {
  lots: BenefitLotResult[];
  total: Decimal;
  /** True when a missing exercisable-date value means the benefit may be overstated. */
  mayBeOverstated: boolean;
}

/**
 * PR 11/2012 para 6.2.3 (s.32(1A) ITA 1967): the lower of market value on the exercisable date
 * and on the exercise date, less the price paid. A negative result is treated as nil (assumption).
 */
export function calculateTaxableBenefit(input: {
  lots: readonly BenefitLot[];
  exercisePrice: Numeric;
  exerciseDateValue: Numeric;
}): TaxableBenefitResult {
  const price = positive(input.exercisePrice, 'exercisePrice');
  const onExercise = nonNegative(input.exerciseDateValue, 'exerciseDateValue');
  let mayBeOverstated = false;
  const lots = input.lots.map((lot): BenefitLotResult => {
    const units = wholeUnits(lot.units, 'units');
    const onExercisable =
      lot.exercisableDateValue === null
        ? null
        : positive(lot.exercisableDateValue, 'exercisableDateValue');
    const useExercisable = onExercisable !== null && onExercisable.lt(onExercise);
    const valuePerShare = useExercisable ? onExercisable : onExercise;
    const benefit = Decimal.max(0, valuePerShare.minus(price)).times(units);
    if (onExercisable === null && benefit.gt(0)) mayBeOverstated = true;
    return {
      units,
      valuePerShare,
      basis:
        onExercisable === null
          ? 'exercise-date-only'
          : useExercisable
            ? 'exercisable-date'
            : 'exercise-date',
      benefit,
    };
  });
  return { lots, total: lots.reduce((sum, l) => sum.plus(l.benefit), ZERO), mayBeOverstated };
}
