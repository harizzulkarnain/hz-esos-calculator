export interface TaxBand {
  /** Upper limit of the band in RM, inclusive. null = no limit. */
  upTo: number | null;
  ratePercent: number;
}

export interface TaxYearTable {
  yearOfAssessment: number;
  /** provisional = not yet checked against the gazetted Act or an LHDN publication. */
  status: 'confirmed' | 'provisional';
  bands: readonly TaxBand[];
  individualRelief: number;
  rebate: { maxChargeableIncome: number; amount: number };
  sources: readonly { title: string; url: string }[];
}

const RATES_2023: readonly TaxBand[] = [
  { upTo: 5_000, ratePercent: 0 },
  { upTo: 20_000, ratePercent: 1 },
  { upTo: 35_000, ratePercent: 3 },
  { upTo: 50_000, ratePercent: 6 },
  { upTo: 70_000, ratePercent: 11 },
  { upTo: 100_000, ratePercent: 19 },
  { upTo: 400_000, ratePercent: 25 },
  { upTo: 600_000, ratePercent: 26 },
  { upTo: 2_000_000, ratePercent: 28 },
  { upTo: null, ratePercent: 30 },
];

const RATES_2027: readonly TaxBand[] = [
  { upTo: 5_000, ratePercent: 0 },
  { upTo: 20_000, ratePercent: 1 },
  { upTo: 35_000, ratePercent: 3 },
  { upTo: 50_000, ratePercent: 6 },
  { upTo: 70_000, ratePercent: 11 },
  { upTo: 100_000, ratePercent: 18 },
  { upTo: 150_000, ratePercent: 24 },
  { upTo: 400_000, ratePercent: 25 },
  { upTo: 600_000, ratePercent: 26 },
  { upTo: 1_000_000, ratePercent: 28 },
  { upTo: null, ratePercent: 30 },
];

const REBATE = { maxChargeableIncome: 35_000, amount: 400 };

const LHDN_RATES = {
  title: 'LHDN: Tax Rate, Year of Assessment 2023, 2024 & 2025',
  url: 'https://www.hasil.gov.my/en/individu/kadar-cukai/',
};
const LHDN_RELIEFS = {
  title: 'LHDN: Tax Relief (individual relief RM9,000)',
  url: 'https://www.hasil.gov.my/en/individu/pelepasan-cukai/',
};
const LHDN_PCB_2026 = {
  title: 'LHDN: Specification for MTD Calculations Using Computerised Calculation 2026',
  url: 'https://www.hasil.gov.my/wp-content/uploads/spesifikasi-kaedah-pengiraan-berkomputer-pcb-2026.pdf',
};

const current = (yearOfAssessment: number, sources: TaxYearTable['sources']): TaxYearTable => ({
  yearOfAssessment,
  status: 'confirmed',
  bands: RATES_2023,
  individualRelief: 9_000,
  rebate: REBATE,
  sources,
});

/** Resident individuals only. */
export const DEFAULT_TAX_TABLES: readonly TaxYearTable[] = [
  current(2023, [LHDN_RATES, LHDN_RELIEFS]),
  current(2024, [LHDN_RATES, LHDN_RELIEFS]),
  current(2025, [LHDN_RATES, LHDN_RELIEFS]),
  current(2026, [LHDN_PCB_2026]),
  {
    yearOfAssessment: 2027,
    status: 'provisional',
    bands: RATES_2027,
    individualRelief: 12_000,
    rebate: REBATE,
    sources: [
      {
        title: "Rödl & Partner: Malaysia's Finance Bill 2026 (secondary source)",
        url: 'https://www.roedl.com/en/insights/malaysias-finance-bill-2026/',
      },
    ],
  },
];
