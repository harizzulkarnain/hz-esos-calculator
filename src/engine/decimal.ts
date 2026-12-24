import DecimalBase from 'decimal.js';

/** Isolated constructor, so other code changing decimal.js defaults cannot affect money. */
export const Decimal = DecimalBase.clone({ precision: 40, rounding: DecimalBase.ROUND_HALF_UP });
export type Decimal = DecimalBase;
export type Numeric = string | number | Decimal;

export const ZERO: Decimal = new Decimal(0);

export class ValidationError extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export function toDecimal(value: Numeric, field: string): Decimal {
  let result: Decimal;
  try {
    result = new Decimal(value);
  } catch {
    throw new ValidationError(field, `${field} must be a number.`);
  }
  if (!result.isFinite()) throw new ValidationError(field, `${field} must be a finite number.`);
  return result;
}

export function nonNegative(value: Numeric, field: string): Decimal {
  const result = toDecimal(value, field);
  if (result.isNegative() && !result.isZero()) {
    throw new ValidationError(field, `${field} cannot be negative.`);
  }
  return result;
}

export function positive(value: Numeric, field: string): Decimal {
  const result = nonNegative(value, field);
  if (result.isZero()) throw new ValidationError(field, `${field} must be greater than zero.`);
  return result;
}

/** Share and option quantities are whole units. */
export function wholeUnits(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new ValidationError(field, `${field} must be a whole number of zero or more.`);
  }
  return value;
}

/** Per-share price: at least 2 decimals, more when the price has them. */
export function formatPrice(value: Decimal): string {
  return `RM${value.toFixed(Math.max(2, value.decimalPlaces()))}`;
}

/** Display only: rounds to sen. Never feed the result back into a calculation. */
export function formatRM(value: Decimal): string {
  const rounded = value.toDecimalPlaces(2);
  const [whole = '0', sen = '00'] = rounded.abs().toFixed(2).split('.');
  const sign = rounded.isNegative() && !rounded.isZero() ? '-' : '';
  return `${sign}RM${whole.replace(/\B(?=(\d{3})+$)/g, ',')}.${sen}`;
}
