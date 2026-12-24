import { ValidationError } from './decimal';

/** Calendar date as YYYY-MM-DD. Plain strings avoid time-zone shifts and sort correctly. */
export type IsoDate = string;

export function assertDate(value: IsoDate, field: string): IsoDate {
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  if (!valid) throw new ValidationError(field, `${field} must be a valid date (YYYY-MM-DD).`);
  return value;
}

/** Adds calendar months; the day is clamped to the end of a shorter month. */
export function addMonths(date: IsoDate, months: number): IsoDate {
  assertDate(date, 'date');
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}
