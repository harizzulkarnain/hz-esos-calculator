import {
  Decimal,
  ValidationError,
  formatRM,
  positive,
  toDecimal,
  wholeUnits,
  type Numeric,
} from '../decimal';
import type { IsoDate } from '../dates';
import {
  calculateTaxableBenefit,
  type BenefitLot,
  type TaxableBenefitResult,
} from '../tax-my/esos-benefit';
import {
  estimateIncrementalTax,
  type IncomeProfile,
  type IncrementalTaxResult,
} from '../tax-my/income-tax';
import type { TaxYearTable } from '../tax-my/tables';
import { calculateBalance, exercisePriceOn, planExercise } from '../vesting/vesting';
import type { GrantTerms, Holding } from '../vesting/types';

export interface ExerciseValue {
  units: number;
  exercisePrice: Decimal;
  marketPrice: Decimal;
  exerciseCost: Decimal;
  marketValue: Decimal;
  /** Negative when the market price is below the exercise price. */
  grossGain: Decimal;
  /** null when the exercise cost is zero. */
  returnOnCostPercent: Decimal | null;
}

export function calculateExerciseValue(input: {
  units: number;
  exercisePrice: Numeric;
  marketPrice: Numeric;
}): ExerciseValue {
  const units = wholeUnits(input.units, 'units');
  const exercisePrice = positive(input.exercisePrice, 'exercisePrice');
  const marketPrice = positive(input.marketPrice, 'marketPrice');
  const exerciseCost = exercisePrice.times(units);
  const marketValue = marketPrice.times(units);
  const grossGain = marketValue.minus(exerciseCost);
  return {
    units,
    exercisePrice,
    marketPrice,
    exerciseCost,
    marketValue,
    grossGain,
    returnOnCostPercent: exerciseCost.isZero() ? null : grossGain.div(exerciseCost).times(100),
  };
}

export type WarningCode =
  | 'BELOW_EXERCISE_PRICE'
  | 'TAX_MAY_BE_OVERSTATED'
  | 'TAX_YEAR_PROVISIONAL'
  | 'TAX_VALUE_IS_CURRENT_PRICE'
  | 'EXCEEDS_AVAILABLE';

export interface CalculationStep {
  label: string;
  formula: string;
  result: string;
}

export interface EstimateInput {
  lots: readonly BenefitLot[];
  exercisePrice: Numeric;
  marketPrice: Numeric;
  /** Average of high and low on the exercise date. Omit to use the market price as an estimate. */
  exerciseDateValue?: Numeric;
  income: IncomeProfile;
  taxTable: TaxYearTable;
}

export interface ExerciseEstimate extends ExerciseValue {
  taxableBenefit: TaxableBenefitResult;
  tax: IncrementalTaxResult;
  /** Gross gain less incremental tax. A paper value until the shares are sold. */
  netBenefit: Decimal;
  /** Exercise cost plus incremental tax. */
  cashToExerciseAndHold: Decimal;
  warnings: WarningCode[];
  steps: CalculationStep[];
}

export function estimateExercise(input: EstimateInput): ExerciseEstimate {
  const units = input.lots.reduce((sum, lot) => sum + wholeUnits(lot.units, 'units'), 0);
  const value = calculateExerciseValue({ ...input, units });
  const taxableBenefit = calculateTaxableBenefit({
    lots: input.lots,
    exercisePrice: input.exercisePrice,
    exerciseDateValue: input.exerciseDateValue ?? value.marketPrice,
  });
  const tax = estimateIncrementalTax(input.income, taxableBenefit.total, input.taxTable);
  const netBenefit = value.grossGain.minus(tax.incrementalTax);
  const cashToExerciseAndHold = value.exerciseCost.plus(tax.incrementalTax);

  const warnings: WarningCode[] = [];
  if (value.marketPrice.lt(value.exercisePrice)) warnings.push('BELOW_EXERCISE_PRICE');
  if (taxableBenefit.mayBeOverstated) warnings.push('TAX_MAY_BE_OVERSTATED');
  if (input.exerciseDateValue === undefined) warnings.push('TAX_VALUE_IS_CURRENT_PRICE');
  if (tax.tableStatus === 'provisional') warnings.push('TAX_YEAR_PROVISIONAL');

  return {
    ...value,
    taxableBenefit,
    tax,
    netBenefit,
    cashToExerciseAndHold,
    warnings,
    steps: explain(value, taxableBenefit, tax, netBenefit, cashToExerciseAndHold),
  };
}

function explain(
  v: ExerciseValue,
  benefit: TaxableBenefitResult,
  tax: IncrementalTaxResult,
  netBenefit: Decimal,
  cash: Decimal,
): CalculationStep[] {
  // Prices keep more than 2 decimals where they have them, such as high/low averages.
  const price = (p: Decimal) => `RM${p.toFixed(Math.max(2, p.decimalPlaces()))}`;
  const count = v.units.toLocaleString('en-US');
  const lotFormula = benefit.lots
    .filter((l) => l.units > 0)
    .map(
      (l) =>
        `${l.units.toLocaleString('en-US')} × max(0, ${price(l.valuePerShare)} − ${price(v.exercisePrice)})`,
    )
    .join(' + ');
  return [
    {
      label: 'Exercise cost',
      formula: `${count} × ${price(v.exercisePrice)}`,
      result: formatRM(v.exerciseCost),
    },
    {
      label: 'Market value',
      formula: `${count} × ${price(v.marketPrice)}`,
      result: formatRM(v.marketValue),
    },
    {
      label: 'Gross gain',
      formula: `${formatRM(v.marketValue)} − ${formatRM(v.exerciseCost)}`,
      result: formatRM(v.grossGain),
    },
    {
      label: 'Taxable ESOS benefit',
      formula: lotFormula || 'No units exercised',
      result: formatRM(benefit.total),
    },
    {
      label: 'Tax without ESOS',
      formula: `YA ${tax.yearOfAssessment} rates on ${formatRM(tax.withoutEsos.chargeableIncome)}`,
      result: formatRM(tax.withoutEsos.tax),
    },
    {
      label: 'Tax with ESOS',
      formula: `YA ${tax.yearOfAssessment} rates on ${formatRM(tax.withEsos.chargeableIncome)}`,
      result: formatRM(tax.withEsos.tax),
    },
    {
      label: 'Incremental tax',
      formula: `${formatRM(tax.withEsos.tax)} − ${formatRM(tax.withoutEsos.tax)}`,
      result: formatRM(tax.incrementalTax),
    },
    {
      label: 'Estimated net benefit',
      formula: `${formatRM(v.grossGain)} − ${formatRM(tax.incrementalTax)}`,
      result: formatRM(netBenefit),
    },
    {
      label: 'Cash needed to exercise and hold',
      formula: `${formatRM(v.exerciseCost)} + ${formatRM(tax.incrementalTax)}`,
      result: formatRM(cash),
    },
  ];
}

export interface GrantScenarioInput {
  grant: GrantTerms;
  holding: Holding;
  /** Planned exercise date. Sets the balance, the exercise price and the tax year. */
  exerciseDate: IsoDate;
  marketPrice: Numeric;
  exerciseDateValue?: Numeric;
  income: IncomeProfile;
  taxTable: TaxYearTable;
}

/** Full estimate for a quantity under a grant, enforcing the available balance. */
export function estimateForGrant(input: GrantScenarioInput, units: number): ExerciseEstimate {
  const { grant, holding, exerciseDate, taxTable } = input;
  if (taxTable.yearOfAssessment !== Number(exerciseDate.slice(0, 4))) {
    throw new ValidationError(
      'yearOfAssessment',
      'The year of assessment must be the year in which the options are exercised.',
    );
  }
  const balance = calculateBalance(grant, holding, exerciseDate);
  const { lots, exceedsAvailable } = planExercise(grant, balance, units);
  const estimate = estimateExercise({
    ...input,
    lots,
    exercisePrice: exercisePriceOn(grant, exerciseDate),
  });
  if (exceedsAvailable) estimate.warnings.push('EXCEEDS_AVAILABLE');
  return estimate;
}

/** Side-by-side quantities, for example 1,000 / 5,000 / 10,000 / all available. */
export function compareQuantities(
  input: GrantScenarioInput,
  quantities: readonly number[],
): ExerciseEstimate[] {
  return quantities.map((units) => estimateForGrant(input, units));
}

export const DEFAULT_PRICE_CHANGES = [-10, -5, 0, 5, 10, 20] as const;

/**
 * Moves the exercise-date price only. The exercisable-date value is a past fact and stays fixed,
 * so tax stops rising once the price passes it.
 */
export function priceSensitivity(
  input: GrantScenarioInput,
  units: number,
  changesPercent: readonly number[] = DEFAULT_PRICE_CHANGES,
): { changePercent: number; estimate: ExerciseEstimate }[] {
  return changesPercent.map((changePercent) => {
    const factor = toDecimal(changePercent, 'changePercent').div(100).plus(1);
    const scaled: GrantScenarioInput = {
      ...input,
      marketPrice: positive(input.marketPrice, 'marketPrice').times(factor),
    };
    if (input.exerciseDateValue !== undefined) {
      scaled.exerciseDateValue = positive(input.exerciseDateValue, 'exerciseDateValue').times(factor);
    }
    return { changePercent, estimate: estimateForGrant(scaled, units) };
  });
}

/** Cash position for shares already sold or planned for sale. */
export function calculateSale(input: {
  unitsSold: number;
  salePrice: Numeric;
  sellingCosts?: Numeric;
  estimate: ExerciseEstimate;
}): { proceeds: Decimal; netCash: Decimal } {
  const unitsSold = wholeUnits(input.unitsSold, 'unitsSold');
  if (unitsSold > input.estimate.units) {
    throw new ValidationError('unitsSold', 'Units sold cannot exceed units exercised.');
  }
  const costs = toDecimal(input.sellingCosts ?? 0, 'sellingCosts');
  if (costs.lt(0)) throw new ValidationError('sellingCosts', 'sellingCosts cannot be negative.');
  const proceeds = Decimal.sub(positive(input.salePrice, 'salePrice').times(unitsSold), costs);
  return { proceeds, netCash: proceeds.minus(input.estimate.cashToExerciseAndHold) };
}
