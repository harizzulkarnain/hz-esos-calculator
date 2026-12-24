import type { GrantTerms, Moratorium } from '../engine/vesting/types';

export interface PublishedGrant extends GrantTerms {
  name: string;
  /** confirmed = read in a company annual report. unverified = press reports; check the offer letter. */
  status: 'confirmed' | 'unverified';
  notes: readonly string[];
}

/** Same table in the MCEMENT and YTL annual reports for grants vested on 2 January 2024. */
const MORATORIUM_2024: Moratorium = {
  kind: 'schedule',
  steps: [
    { from: '2024-01-02', releasedPercent: 20 },
    { from: '2025-01-01', releasedPercent: 40 },
    { from: '2026-01-01', releasedPercent: 60 },
    { from: '2027-01-01', releasedPercent: 80 },
    { from: '2028-01-01', releasedPercent: 100 },
  ],
};
const ONE_YEAR: Moratorium = { kind: 'months-after-exercise', months: 12 };

const vestsInFull = (exercisableFrom: string): GrantTerms['vesting'] => [
  { exercisableFrom, percent: 100, exercisableDateValue: null },
];

const NEEDS_VALUE = 'The market value on the vesting date is needed for an accurate tax estimate.';
const ADJUSTED =
  'Exercise price adjusted for Warrants 2025/2028. The effective date used is the warrant issue date; confirm it with the notice of adjustment.';
const NEW_OFFER =
  'Taken from press reports. Confirm the offer date, price, vesting and expiry with the offer letter.';

/** Starting values for administrators. They are not an employee's allocation. */
export const PUBLISHED_GRANTS: readonly PublishedGrant[] = [
  {
    id: 'mcement-2023-01',
    name: 'MCEMENT, granted 31 January 2023',
    counter: 'MCEMENT',
    grantDate: '2023-01-31',
    expiryDate: '2032-03-29',
    exercisePrices: [{ from: '2023-01-31', price: '2.29' }],
    vesting: vestsInFull('2024-01-02'),
    moratorium: MORATORIUM_2024,
    status: 'confirmed',
    notes: [NEEDS_VALUE],
  },
  {
    id: 'mcement-2023-03',
    name: 'MCEMENT, granted 24 March 2023',
    counter: 'MCEMENT',
    grantDate: '2023-03-24',
    expiryDate: '2032-03-29',
    exercisePrices: [{ from: '2023-03-24', price: '2.25' }],
    vesting: vestsInFull('2024-01-02'),
    moratorium: MORATORIUM_2024,
    status: 'confirmed',
    notes: [
      NEEDS_VALUE,
      'The annual report gives one vesting date without naming each grant. Confirm that it applies here.',
    ],
  },
  {
    id: 'ytl-2022-01',
    name: 'YTL, granted 27 January 2022',
    counter: 'YTL',
    grantDate: '2022-01-27',
    expiryDate: '2031-01-05',
    exercisePrices: [
      { from: '2022-01-27', price: '0.50' },
      { from: '2025-06-03', price: '0.46' },
    ],
    vesting: vestsInFull('2024-01-02'),
    moratorium: MORATORIUM_2024,
    status: 'confirmed',
    notes: [NEEDS_VALUE, ADJUSTED],
  },
  {
    id: 'ytl-2022-05',
    name: 'YTL, granted 23 May 2022',
    counter: 'YTL',
    grantDate: '2022-05-23',
    expiryDate: '2031-01-05',
    exercisePrices: [
      { from: '2022-05-23', price: '0.53' },
      { from: '2025-06-03', price: '0.49' },
    ],
    vesting: vestsInFull('2024-01-02'),
    moratorium: MORATORIUM_2024,
    status: 'confirmed',
    notes: [NEEDS_VALUE, ADJUSTED],
  },
  {
    id: 'ytl-2024-12',
    name: 'YTL, granted 26 December 2024',
    counter: 'YTL',
    grantDate: '2024-12-26',
    expiryDate: '2031-01-05',
    exercisePrices: [
      { from: '2024-12-26', price: '2.29' },
      { from: '2025-06-03', price: '2.12' },
    ],
    vesting: vestsInFull('2027-12-26'),
    moratorium: ONE_YEAR,
    status: 'confirmed',
    notes: [ADJUSTED],
  },
  {
    id: 'mcement-2026-12',
    name: 'MCEMENT, offered December 2026',
    counter: 'MCEMENT',
    grantDate: '2026-12-18',
    expiryDate: '2032-03-29',
    exercisePrices: [{ from: '2026-12-18', price: '3.89' }],
    vesting: vestsInFull('2029-12-18'),
    moratorium: ONE_YEAR,
    status: 'unverified',
    notes: [NEW_OFFER],
  },
  {
    id: 'ytl-2026-12',
    name: 'YTL, offered 10 December 2026',
    counter: 'YTL',
    grantDate: '2026-12-10',
    expiryDate: '2031-01-05',
    exercisePrices: [{ from: '2026-12-10', price: '1.53' }],
    vesting: vestsInFull('2029-12-10'),
    moratorium: ONE_YEAR,
    status: 'unverified',
    notes: [NEW_OFFER],
  },
];
