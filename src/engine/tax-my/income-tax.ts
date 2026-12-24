import { Decimal, ValidationError, ZERO, nonNegative, positive, type Numeric } from '../decimal';
import { DEFAULT_TAX_TABLES, type TaxYearTable } from './tables';

export function getTaxTable(
  yearOfAssessment: number,
  tables: readonly TaxYearTable[] = DEFAULT_TAX_TABLES,
): TaxYearTable {
  const table = tables.find((t) => t.yearOfAssessment === yearOfAssessment);
  if (!table) {
    throw new ValidationError(
      'yearOfAssessment',
      `No tax table is available for year of assessment ${yearOfAssessment}.`,
    );
  }
  return table;
}

/**
 * For exercise dates beyond the last published table, reuses the latest rates and marks them
 * provisional. Earlier years are never substituted.
 */
export function getTaxTableOrProjection(
  yearOfAssessment: number,
  tables: readonly TaxYearTable[] = DEFAULT_TAX_TABLES,
): { table: TaxYearTable; projectedFrom: number | null } {
  const latest = [...tables].sort((a, b) => a.yearOfAssessment - b.yearOfAssessment).at(-1);
  if (latest && yearOfAssessment > latest.yearOfAssessment) {
    return {
      table: { ...latest, yearOfAssessment, status: 'provisional' },
      projectedFrom: latest.yearOfAssessment,
    };
  }
  return { table: getTaxTable(yearOfAssessment, tables), projectedFrom: null };
}

/** Guards tables edited by an administrator. */
export function validateTaxTable(table: TaxYearTable): void {
  const fail = (message: string): never => {
    throw new ValidationError('bands', message);
  };
  if (table.bands.length === 0) fail('A tax table needs at least one band.');
  let previous = 0;
  table.bands.forEach((band, i) => {
    const last = i === table.bands.length - 1;
    if (last !== (band.upTo === null)) fail('Only the last band must have no upper limit.');
    if (band.upTo !== null) {
      if (!(band.upTo > previous)) fail('Band limits must increase.');
      previous = band.upTo;
    }
    if (!(band.ratePercent >= 0 && band.ratePercent <= 100)) fail('Rates must be 0 to 100.');
  });
  nonNegative(table.individualRelief, 'individualRelief');
  nonNegative(table.rebate.amount, 'rebate.amount');
  nonNegative(table.rebate.maxChargeableIncome, 'rebate.maxChargeableIncome');
}

export interface BandTax {
  from: number;
  upTo: number | null;
  ratePercent: number;
  taxedAmount: Decimal;
  tax: Decimal;
}

export interface TaxComputation {
  chargeableIncome: Decimal;
  bands: BandTax[];
  taxBeforeRebate: Decimal;
  rebate: Decimal;
  tax: Decimal;
}

export function computeIncomeTax(
  chargeableIncome: Numeric,
  table: TaxYearTable,
  options: { spouseRebate?: boolean } = {},
): TaxComputation {
  validateTaxTable(table);
  const income = nonNegative(chargeableIncome, 'chargeableIncome');
  const bands: BandTax[] = [];
  let from = 0;
  let taxBeforeRebate = ZERO;
  for (const band of table.bands) {
    if (income.lte(from)) break;
    const top = band.upTo === null ? income : Decimal.min(income, band.upTo);
    const taxedAmount = top.minus(from);
    const tax = taxedAmount.times(band.ratePercent).div(100);
    bands.push({ from, upTo: band.upTo, ratePercent: band.ratePercent, taxedAmount, tax });
    taxBeforeRebate = taxBeforeRebate.plus(tax);
    if (band.upTo === null) break;
    from = band.upTo;
  }
  const entitlement = income.lte(table.rebate.maxChargeableIncome)
    ? new Decimal(table.rebate.amount).times(options.spouseRebate ? 2 : 1)
    : ZERO;
  const rebate = Decimal.min(entitlement, taxBeforeRebate);
  return {
    chargeableIncome: income,
    bands,
    taxBeforeRebate,
    rebate,
    tax: taxBeforeRebate.minus(rebate),
  };
}

export interface IncomeProfile {
  annualBasicSalary: Numeric;
  monthlyAllowances?: Numeric;
  annualBonus?: Numeric;
  /** Includes any other ESOS benefit already exercised in the same year. */
  otherEmploymentIncome?: Numeric;
  /** Reliefs and deductions on top of the automatic individual relief (EPF, spouse, children...). */
  otherReliefs?: Numeric;
  /** PCB or other tax already paid or expected to be paid for the year. */
  taxAlreadyPaid?: Numeric;
  spouseRebate?: boolean;
}

export interface IncrementalTaxResult {
  yearOfAssessment: number;
  tableStatus: TaxYearTable['status'];
  employmentIncome: Decimal;
  totalReliefs: Decimal;
  withoutEsos: TaxComputation;
  withEsos: TaxComputation;
  /** Tax with ESOS less tax without ESOS. */
  incrementalTax: Decimal;
  /** Incremental tax as a percentage of the taxable benefit; null if there is no benefit. */
  effectiveRatePercent: Decimal | null;
  /** Total tax with ESOS less tax already paid. Negative means a possible refund. */
  balanceOfTax: Decimal;
}

export function estimateIncrementalTax(
  profile: IncomeProfile,
  taxableBenefit: Numeric,
  table: TaxYearTable,
): IncrementalTaxResult {
  const benefit = nonNegative(taxableBenefit, 'taxableBenefit');
  const employmentIncome = nonNegative(profile.annualBasicSalary, 'annualBasicSalary')
    .plus(nonNegative(profile.monthlyAllowances ?? 0, 'monthlyAllowances').times(12))
    .plus(nonNegative(profile.annualBonus ?? 0, 'annualBonus'))
    .plus(nonNegative(profile.otherEmploymentIncome ?? 0, 'otherEmploymentIncome'));
  const totalReliefs = nonNegative(profile.otherReliefs ?? 0, 'otherReliefs').plus(
    table.individualRelief,
  );
  const options = { spouseRebate: profile.spouseRebate ?? false };
  const chargeable = (income: Decimal) => Decimal.max(0, income.minus(totalReliefs));
  const withoutEsos = computeIncomeTax(chargeable(employmentIncome), table, options);
  const withEsos = computeIncomeTax(chargeable(employmentIncome.plus(benefit)), table, options);
  const incrementalTax = withEsos.tax.minus(withoutEsos.tax);
  return {
    yearOfAssessment: table.yearOfAssessment,
    tableStatus: table.status,
    employmentIncome,
    totalReliefs,
    withoutEsos,
    withEsos,
    incrementalTax,
    effectiveRatePercent: benefit.isZero() ? null : incrementalTax.div(benefit).times(100),
    balanceOfTax: withEsos.tax.minus(nonNegative(profile.taxAlreadyPaid ?? 0, 'taxAlreadyPaid')),
  };
}

/** PR 11/2012 para 5.5.1: market value of a listed share is the average of the day's high and low. */
export function listedMarketValue(high: Numeric, low: Numeric): Decimal {
  const h = positive(high, 'high');
  const l = positive(low, 'low');
  if (h.lt(l)) throw new ValidationError('high', 'The day high cannot be below the day low.');
  return h.plus(l).div(2);
}
