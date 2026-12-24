import type { Numeric } from '../decimal';
import type { IsoDate } from '../dates';

export interface VestingTranche {
  /** Date from which this part can be exercised. */
  exercisableFrom: IsoDate;
  /** Share of the total allocation, 0-100. All tranches must add up to 100. */
  percent: number;
  /** Average of the day's high and low on that date (PR 11/2012); null until known. */
  exercisableDateValue: Numeric | null;
}

/** A restriction on selling shares after exercise. It never limits exercising. */
export type Moratorium =
  | { kind: 'none' }
  | {
      kind: 'schedule';
      /** Cumulative percentage of the total allocation that is free to sell from each date. */
      steps: readonly { from: IsoDate; releasedPercent: number }[];
    }
  | { kind: 'months-after-exercise'; months: number };

/** Terms set by an administrator, the same for every employee in the grant. */
export interface GrantTerms {
  id: string;
  counter: string;
  grantDate: IsoDate;
  /** Last date the options can be exercised. */
  expiryDate: IsoDate;
  /** Price history, because corporate actions can adjust it. Oldest first. */
  exercisePrices: readonly { from: IsoDate; price: Numeric }[];
  vesting: readonly VestingTranche[];
  moratorium: Moratorium;
  /** Administrator exception: permits calculating beyond the available balance. */
  allowExceedAvailable?: boolean;
}

/** One employee's position under a grant. */
export interface Holding {
  allocation: number;
  exercises: readonly { date: IsoDate; units: number }[];
  disposals?: readonly { date: IsoDate; units: number }[];
  /** Options forfeited, for example on leaving service. Newest tranches are reduced first. */
  forfeited?: number;
}
