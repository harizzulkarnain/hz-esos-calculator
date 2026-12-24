import {
  ValidationError,
  calculateBalance,
  estimateForGrant,
  getTaxTableOrProjection,
  listedMarketValue,
  positive,
  type ExerciseEstimate,
  type GrantBalance,
  type GrantScenarioInput,
  type Holding,
  type TaxYearTable,
  type WarningCode,
} from '../engine';
import { PUBLISHED_GRANTS, type PublishedGrant } from '../data/grants';

/** Everything the employee types, kept as text so half-typed numbers are not altered. */
export interface FormState {
  grantId: string;
  allocation: string;
  exercises: { id: number; date: string; units: string }[];
  sold: string;
  exerciseDate: string;
  units: string;
  marketPrice: string;
  vestingValue: string;
  dayHigh: string;
  dayLow: string;
  salary: string;
  allowances: string;
  bonus: string;
  otherIncome: string;
  reliefs: string;
  taxPaid: string;
}

export type FormField = keyof FormState;

export const emptyForm = (today: string): FormState => ({
  grantId: PUBLISHED_GRANTS[0]!.id,
  allocation: '',
  exercises: [],
  sold: '',
  exerciseDate: today,
  units: '',
  marketPrice: '',
  vestingValue: '',
  dayHigh: '',
  dayLow: '',
  salary: '',
  allowances: '',
  bonus: '',
  otherIncome: '',
  reliefs: '',
  taxPaid: '',
});

/** Invented figures that show how the calculator works. Not market data and not a real person. */
export const exampleForm = (today: string): FormState => ({
  ...emptyForm(today),
  allocation: '50,000',
  exercises: [{ id: 1, date: '2025-03-03', units: '10,000' }],
  units: '10,000',
  marketPrice: '4.00',
  vestingValue: '3.50',
  salary: '96,000',
  allowances: '500',
  bonus: '12,000',
  reliefs: '9,000',
});

/** Malaysian calendar date, whatever the device time zone. */
export const todayInMalaysia = (now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(now);

/** Accepts 10000, 10,000 and 1,234.50. Returns null when blank. */
export function parseNumber(text: string, field: FormField): string | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(trimmed)) {
    throw new ValidationError(field, 'Enter a number, for example 10,000.');
  }
  return trimmed.replaceAll(',', '');
}

export function parseUnits(text: string, field: FormField): number | null {
  const value = parseNumber(text, field);
  if (value === null) return null;
  const units = Number(value);
  if (!Number.isSafeInteger(units)) throw new ValidationError(field, 'Enter whole units only.');
  return units;
}

export type ModelWarning = WarningCode | 'GRANT_UNVERIFIED' | 'TAX_YEAR_PROJECTED';

export interface Model {
  grant: PublishedGrant;
  errors: Partial<Record<FormField, string>>;
  /** Inputs still needed before a result can be shown. */
  missing: FormField[];
  balance: GrantBalance | null;
  /** Position straight after the planned exercise. */
  balanceAfter: GrantBalance | null;
  /** Ready for scenarios and sensitivity once the holding and price are valid. */
  scenario: GrantScenarioInput | null;
  estimate: ExerciseEstimate | null;
  /** False until a salary is entered. Tax must not be shown before then. */
  hasIncome: boolean;
  taxTable: TaxYearTable | null;
  projectedFrom: number | null;
  warnings: ModelWarning[];
}

const ENGINE_FIELDS: Record<string, FormField> = {
  allocation: 'allocation',
  exercises: 'exercises',
  disposals: 'sold',
  units: 'units',
  marketPrice: 'marketPrice',
  exercisePrice: 'exerciseDate',
  yearOfAssessment: 'exerciseDate',
  asOf: 'exerciseDate',
  date: 'exerciseDate',
  high: 'dayHigh',
  low: 'dayLow',
  exercisableDateValue: 'vestingValue',
};

export function buildModel(form: FormState): Model {
  const errors: Model['errors'] = {};
  const attempt = <T>(field: FormField, run: () => T): T | null => {
    try {
      return run();
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      const target = ENGINE_FIELDS[error.field] ?? field;
      errors[target] ??= error.message;
      return null;
    }
  };
  const number = (field: Exclude<FormField, 'exercises'>) =>
    attempt(field, () => parseNumber(form[field], field));
  const price = (field: 'marketPrice' | 'vestingValue' | 'dayHigh' | 'dayLow') =>
    attempt(field, () => {
      const value = parseNumber(form[field], field);
      if (value !== null && positive(value, field).isZero()) return null;
      return value;
    });

  const published = PUBLISHED_GRANTS.find((g) => g.id === form.grantId) ?? PUBLISHED_GRANTS[0]!;
  const vestingValue = price('vestingValue');
  const grant: PublishedGrant = {
    ...published,
    vesting: published.vesting.map((t) => ({ ...t, exercisableDateValue: vestingValue })),
  };

  const allocation = attempt('allocation', () => parseUnits(form.allocation, 'allocation'));
  const units = attempt('units', () => parseUnits(form.units, 'units'));
  const sold = attempt('sold', () => parseUnits(form.sold, 'sold'));
  const exercises = attempt('exercises', () =>
    form.exercises
      .filter((e) => e.units.trim() !== '' || e.date !== '')
      .map((e) => {
        const count = parseUnits(e.units, 'exercises');
        if (count === null || e.date === '') {
          throw new ValidationError('exercises', 'Enter both a date and a number of units.');
        }
        if (e.date > form.exerciseDate) {
          throw new ValidationError(
            'exercises',
            'Past exercises must be dated on or before the planned exercise date.',
          );
        }
        return { date: e.date, units: count };
      }),
  );

  const missing: FormField[] = [];
  if (form.allocation.trim() === '') missing.push('allocation');
  if (form.marketPrice.trim() === '') missing.push('marketPrice');
  if (form.units.trim() === '') missing.push('units');

  const holding: Holding | null =
    allocation !== null && exercises !== null && !errors.sold
      ? {
          allocation,
          exercises,
          disposals: sold ? [{ date: form.exerciseDate, units: sold }] : [],
        }
      : null;
  const balance = holding
    ? attempt('allocation', () => calculateBalance(grant, holding, form.exerciseDate))
    : null;

  const year = Number(form.exerciseDate.slice(0, 4));
  const tax = attempt('exerciseDate', () => getTaxTableOrProjection(year));

  const marketPrice = price('marketPrice');
  const high = price('dayHigh');
  const low = price('dayLow');
  if ((high === null) !== (low === null) && !errors.dayHigh && !errors.dayLow) {
    errors[high === null ? 'dayHigh' : 'dayLow'] = 'Enter both the high and the low.';
  }
  const exerciseDateValue =
    high !== null && low !== null ? attempt('dayHigh', () => listedMarketValue(high, low)) : null;

  const salary = number('salary');
  const income = {
    annualBasicSalary: salary ?? 0,
    monthlyAllowances: number('allowances') ?? 0,
    annualBonus: number('bonus') ?? 0,
    otherEmploymentIncome: number('otherIncome') ?? 0,
    otherReliefs: number('reliefs') ?? 0,
    taxAlreadyPaid: number('taxPaid') ?? 0,
  };
  const incomeFields = ['salary', 'allowances', 'bonus', 'otherIncome', 'reliefs', 'taxPaid'] as const;
  // An invalid income or valuation entry hides the tax rather than showing a wrong figure.
  const valuationFields = ['vestingValue', 'dayHigh', 'dayLow'] as const;
  const hasIncome =
    salary !== null && [...incomeFields, ...valuationFields].every((field) => !errors[field]);

  const scenario: GrantScenarioInput | null =
    holding && balance && tax && marketPrice !== null
      ? {
          grant,
          holding,
          exerciseDate: form.exerciseDate,
          marketPrice,
          ...(exerciseDateValue ? { exerciseDateValue } : {}),
          income,
          taxTable: tax.table,
        }
      : null;
  const estimate =
    scenario && units !== null ? attempt('units', () => estimateForGrant(scenario, units)) : null;
  const balanceAfter =
    estimate && holding
      ? attempt('units', () =>
          calculateBalance(
            grant,
            {
              ...holding,
              exercises: [
                ...holding.exercises,
                { date: form.exerciseDate, units: estimate.units },
              ],
            },
            form.exerciseDate,
          ),
        )
      : null;

  const warnings: ModelWarning[] = [];
  if (grant.status === 'unverified') warnings.push('GRANT_UNVERIFIED');
  for (const w of estimate?.warnings ?? []) {
    const taxOnly = w !== 'BELOW_EXERCISE_PRICE' && w !== 'EXCEEDS_AVAILABLE';
    if (taxOnly && !hasIncome) continue;
    if (w === 'TAX_YEAR_PROVISIONAL' && tax?.projectedFrom) warnings.push('TAX_YEAR_PROJECTED');
    else warnings.push(w);
  }

  return {
    grant,
    errors,
    missing,
    balance,
    balanceAfter,
    scenario,
    estimate,
    hasIncome,
    taxTable: tax?.table ?? null,
    projectedFrom: tax?.projectedFrom ?? null,
    warnings,
  };
}
