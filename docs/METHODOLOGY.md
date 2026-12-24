# YTL ESOS Exercise Calculator: calculation methodology

Status: **approved 24 December 2026; implemented in `src/engine`.** Researched 23–24 December 2026. Open items in section 6 still apply.

This is an independent planning tool. It is not an official YTL, LHDN or Bursa Malaysia publication.

Labels used below:

- **Confirmed**: read directly in a company annual report or an LHDN document.
- **Secondary**: reported by a press, adviser or aggregator page only.
- **Assumption**: our own modelling choice.
- **Open**: must be confirmed before go-live.

## 1. Scheme rules

### 1.1 Grants

| Counter | Grant date | Exercise price (RM) | Exercisable from | Scheme expiry | Status |
|---|---|---|---|---|---|
| MCEMENT (3794) | 31 Jan 2023 | 2.29 | 2 Jan 2024 | 29 Mar 2032 | Confirmed [1] |
| MCEMENT (3794) | 24 Mar 2023 | 2.25 | 2 Jan 2024 (Open: the note does not list dates per grant) | 29 Mar 2032 | Confirmed [1], except as noted |
| MCEMENT (3794) | Dec 2026 | 3.89 | 3 years after offer (Dec 2029) | 29 Mar 2032 if under ESOS 2022 (Open) | Secondary [7] |
| YTL (4677) | 27 Jan 2022 | 0.46 (adjusted) | 2 Jan 2024 | 5 Jan 2031 | Confirmed [2] |
| YTL (4677) | 23 May 2022 | 0.49 (adjusted) | 2 Jan 2024 | 5 Jan 2031 | Confirmed [2] |
| YTL (4677) | 26 Dec 2024 | 2.12 (adjusted) | 26 Dec 2027 | 5 Jan 2031 | Confirmed [2] |
| YTL (4677) | 10 Dec 2026 | 1.53 | 3 years after offer (Dec 2029) | 5 Jan 2031 if under ESOS 2021 (Open) | Secondary [8] |

RM2.29 appears in both companies. YTL Corporation's circular lists prices of RM0.50, RM0.53 and RM2.29 [3], later adjusted to RM0.46, RM0.49 and RM2.12 when Warrants 2025/2028 were issued [2]. The app must therefore identify a grant by **counter and grant date**, never by exercise price alone, and must keep a history of exercise price adjustments.

### 1.2 General terms (both schemes) [1][2]

- Exercise is allowed no earlier than 3 years after the offer date, unless the terms are varied.
- Shares from an exercise cannot be sold for 1 year, or another period set by the Options Committee.
- The price is based on the 5-day VWAP before the offer date, with a discount of up to 10%.
- The Options Committee may cap how much can be exercised in a period.

### 1.3 Sale moratorium on the varied grants

For MCEMENT's 2023 grants and YTL's 2022 grants, the vesting date was set at 2 January 2024 and the retention period was replaced by this table [1][2]:

| From | Released from moratorium (cumulative) | Still restricted |
|---|---|---|
| 2 Jan 2024 | 20% | 80% |
| 1 Jan 2025 | 40% | 60% |
| 1 Jan 2026 | 60% | 40% |
| 1 Jan 2027 | 80% | 20% |
| 1 Jan 2028 | 100% | 0% |

Percentages apply to the total shares in the option. This is a restriction on **selling**, not on exercising. The app therefore tracks three separate quantities: exercisable, exercised, and free to sell.

Open: how the table applies to a partial exercise. Assumption until confirmed: `free to sell = max(0, min(exercised, released % × granted) − sold)`.

## 2. Malaysian tax rules

### 2.1 Confirmed from LHDN

| Rule | Source |
|---|---|
| The benefit is a perquisite under s.13(1)(a) ITA 1967, taxed as employment income under s.4(b) | PR 11/2012 para 5.3 |
| It becomes taxable when the option is **exercised**, in that year of assessment (s.25(1A)) | para 6.2.2 |
| Benefit = the **lower** of market value on the exercisable date and market value on the exercise date, less the price paid (s.32(1A)) | para 6.2.3 |
| Market value of a listed share = (day's high + day's low) ÷ 2, **not** the closing price | para 5.5.1 |
| A non-trading day uses the next trading day | para 5.5.3 |
| Scheduled vesting: each tranche keeps its own exercisable-date value | para 7.1.4, Example 9 |
| Price changes and disposal gains or losses after exercise do not change the employment income | para 6.4 |
| The employee may pay through MTD (PCB) in the month of exercise or over up to 12 months, or pay with the annual return by **written election at the time of exercise**, or arrange instalments with LHDN (CP38) | para 8, 9.2 |
| The employer reports the benefit in Form EA for the year of exercise | para 9.3; Form E/EA notes 2025 item 13 |
| ESOS is "additional remuneration" for MTD if the employee opts for MTD | PCB specification 2026, section 2 |

LHDN lists PR 11/2012 with an amended version dated 14 February 2017, available in Bahasa Malaysia. The rules used here were read in the English original. The amended version shows the same lower-of and high/low-average rules; a full line-by-line comparison is still to be done.

### 2.2 Resident rates

**YA 2023 to 2025** (LHDN tax rate page) and **YA 2026** (LHDN PCB specification 2026):

| Chargeable income (RM) | Rate | Tax at start of band (RM) |
|---|---|---|
| 0 – 5,000 | 0% | 0 |
| 5,001 – 20,000 | 1% | 0 |
| 20,001 – 35,000 | 3% | 150 |
| 35,001 – 50,000 | 6% | 600 |
| 50,001 – 70,000 | 11% | 1,500 |
| 70,001 – 100,000 | 19% | 3,700 |
| 100,001 – 400,000 | 25% | 9,400 |
| 400,001 – 600,000 | 26% | 84,400 |
| 600,001 – 2,000,000 | 28% | 136,400 |
| Above 2,000,000 | 30% | 528,400 |

Individual rebate: RM400 where chargeable income does not exceed RM35,000. The app must handle the loss of this rebate when ESOS pushes income over RM35,000.

**YA 2027** (Secondary [6]; the Finance Bill 2026 is reported as passed by both Houses, gazette not seen):

| Chargeable income (RM) | Rate | Tax at start of band (RM, our calculation) |
|---|---|---|
| Up to 70,000 | unchanged | |
| 70,001 – 100,000 | 18% | 3,700 |
| 100,001 – 150,000 | 24% | 9,100 |
| 150,001 – 400,000 | 25% | 21,100 |
| 400,001 – 600,000 | 26% | 83,600 |
| 600,001 – 1,000,000 | 28% | 135,600 |
| Above 1,000,000 | 30% | 247,600 |

Individual relief is reported to rise from RM9,000 to RM12,000. YA 2027 will be labelled "provisional" until checked against the gazetted Act.

### 2.3 Unclear or needing professional confirmation

1. **Effect of the sale moratorium on valuation.** We found no moratorium discount in the ruling. Assumption: none is applied.
2. **Exercisable date where exercise is capped by period.** If the Options Committee also staggered exercise, each tranche has its own valuation date.
3. **EPF.** Law-firm commentary says share options are not "wages" because they are not remuneration in money. No official KWSP statement was found.
4. **SOCSO / EIS.** No official statement was found.
5. **Sale of listed shares.** Secondary sources say individuals pay no capital gains tax on Bursa-listed shares. Frequent trading could be viewed as business income. Seek advice.
6. **Benefit below zero.** Assumption: the taxable benefit is floored at zero and is not a deductible loss.
7. **Non-residents** pay a flat 30% without reliefs. Out of scope for version 1 unless requested.

## 3. Formulas

```
Exercise cost            = Units × Exercise price
Market value             = Units × Market price
Gross gain               = Units × (Market price − Exercise price)        [may be negative]
Return on exercise cost  = Gross gain ÷ Exercise cost × 100               [n/a if cost = 0]

MV per share (tax)       = (Day high + Day low) ÷ 2
Taxable benefit          = Σ per tranche: Units × max(0, min(MV exercisable, MV exercise) − Exercise price)

Chargeable income        = max(0, Employment income − Reliefs and deductions)
Tax without ESOS (A)     = Progressive tax(Chargeable income) − rebate
Tax with ESOS (B)        = Progressive tax(Income + Taxable benefit − Reliefs) − rebate
Incremental tax          = B − A
Additional tax payable   = B − PCB already paid

Estimated net benefit    = Gross gain − Incremental tax                   [paper value until sold]
Cash needed to exercise and hold = Exercise cost + Incremental tax
Net cash if sold         = Units sold × Sale price − selling costs − Exercise cost − Incremental tax
```

Balances:

```
Available = Exercisable − Exercised − Lapsed        (exercise quantity must not exceed this)
```

Rules:

- If MV on the exercise date is not yet known, use the current price and label it an estimate.
- If MV on the exercisable date is not supplied, use the exercise-date value and warn that tax may be overstated.
- Sensitivity runs change the exercise-date price only; the exercisable-date value is fixed, so tax stops rising once the price passes it.
- Decimal arithmetic throughout. Round to sen for display only.

### Worked example (hypothetical income)

Exercise 10,000 units at RM2.29 with a market price of RM4.24. Chargeable income before ESOS is RM90,000, YA 2026. No exercisable-date value is supplied.

| Item | RM |
|---|---|
| Exercise cost | 22,900.00 |
| Market value | 42,400.00 |
| Gross gain | 19,500.00 |
| Return on exercise cost | 85.15% |
| Tax without ESOS | 7,500.00 |
| Tax with ESOS (chargeable income 109,500) | 11,775.00 |
| **Incremental tax** | **4,275.00** |
| **Net benefit (paper)** | **15,225.00** |
| Cash needed to exercise and hold | 27,175.00 |

The gain crosses the 19% and 25% bands, so a single flat rate would give the wrong answer.

If the exercisable-date value had been RM3.50 (hypothetical), the taxable benefit would fall to RM12,100.

## 4. Market prices

- EODHD's terms prohibit display or redistribution under personal plans, so an employee-facing app needs a commercial agreement.
- Bursa Malaysia charges for website display of prices. A search summary of its 2026 list gave USD15 (end of day), USD30 (delayed) and USD45 (real time) per instrument per website per month. To be confirmed with Bursa.
- No free source with clear display rights was found.

Design: a provider interface with a manual or administrator-entered price first. Every price stores its value, source, timestamp, and type (real time, delayed, end of day, manual). An override is always shown beside the original.

## 5. Architecture

| Area | Choice |
|---|---|
| App | Next.js, TypeScript, Tailwind CSS, Recharts |
| Calculation engines | Pure TypeScript packages using `decimal.js`: `esos`, `tax-my`, `vesting`, `market-price` |
| Tests | Vitest, with LHDN's PR 11/2012 examples and rate tables as fixed test cases |
| Database and login | Supabase (PostgreSQL) with row-level security |
| PDF | Generated in the browser |

**Privacy.** Salary and tax inputs are calculated in the employee's browser and are not sent to the server by default. Saving is opt-in and visible only to that employee. Administrators see counts, never individual figures.

**Reproducibility.** Each saved report stores the price, tax table version, scheme version and inputs used.

**Extensibility.** Companies, schemes, grants and tax years are data, not code.

## 6. Open items

| # | Item | Who can confirm |
|---|---|---|
| 1 | ESOS by-laws and offer letters | HR / Company Secretary |
| 2 | Any annual cap on **exercise**, separate from the sale moratorium | HR / Company Secretary |
| 3 | Moratorium treatment for a partial exercise | HR / Company Secretary |
| 4 | High and low share prices on 2 January 2024 for both counters | Employer's tax or payroll team; Bursa |
| 5 | Terms, offer date and acceptance deadline of the December 2026 grants | Offer letter |
| 6 | Treatment on resignation, retirement or death | By-laws |
| 7 | YA 2027 rates and reliefs | Gazetted Finance Act |
| 8 | EPF, SOCSO and EIS treatment | Payroll / KWSP / PERKESO |
| 9 | Permission to use the YTL name and branding, and to host employee data | Management / IT / Legal |

## 7. Sources

1. Malayan Cement Berhad, *Annual Report 2025*, Note 22(b), and [*Annual Report 2026*](https://cdn.ytlcement.my/ytl-production-media/ytl-media/assets/MCB_Annual_Report_2026_e059030b41.pdf). [2025 PDF](https://cdn.ytlcement.my/ytl-production-media/ytl-media/assets/Malayan_Cement_Berhad_AR_25_c644d044c2.pdf)
2. YTL Corporation Berhad, [*Annual Report 2026*, Note 31(b)](https://newsfile.futunn.com/public/NN-PersistNoticeAttachment/7781/20261030/910_MYX_3720466_en-us_2.pdf) (filing mirror)
3. YTL Corporation Berhad, [circular on the bonus issue of warrants, 2025](https://cdn1.i3investor.com/my/files/dfgs88n/2025/04/10/1569801764--1062508136.pdf) (filing mirror)
4. LHDN, *Public Ruling No. 11/2012: Employee Share Scheme Benefit*, 13 December 2012: [English original](https://www.hasil.gov.my/wp-content/uploads/PR11_2012.pdf), [amended 14 February 2017 (BM)](https://www.hasil.gov.my/wp-content/uploads/KU11_2012_pin_14022017.pdf)
5. LHDN: [Tax rates](https://www.hasil.gov.my/en/individu/kadar-cukai/), [Tax reliefs](https://www.hasil.gov.my/en/individu/pelepasan-cukai/), [PCB specification 2026](https://www.hasil.gov.my/wp-content/uploads/spesifikasi-kaedah-pengiraan-berkomputer-pcb-2026.pdf), [Form E and EA notes 2025](https://www.hasil.gov.my/wp-content/uploads/e_2025_explanatory_notes_2.pdf)
6. Rödl & Partner, [*Malaysia's Finance Bill 2026*](https://www.roedl.com/en/insights/malaysias-finance-bill-2026/). Its table appears to swap the tax amounts for two bands, so ours are recalculated from the rates. Passage: [Bernama](https://www.bernama.com/en/general/news.php?id=2641776), [The Star](https://www.thestar.com.my/news/nation/2026/12/22/dewan-negara-adjourns-after-passing-12-bills)
7. TipRanks, [Malayan Cement offer at RM3.89](https://www.tipranks.com/news/company-announcements/malayan-cement-offers-122265000-esos-options-at-rm3-89-market-price-rm4-28-exercisable-from-three-years) (search summary only)
8. TipRanks, [YTL Corp amended offer](https://www.tipranks.com/news/company-announcements/ytl-amends-employee-share-option-offer-to-345025000-options) (search summary only)
9. Donovan & Ho, [Are employee stock options subject to EPF?](https://dnh.com.my/are-employee-stock-options-subject-to-epf/) (search summary only)
10. EODHD, [Terms and conditions](https://eodhd.com/financial-apis/terms-conditions); Bursa Malaysia, [Market information price list 2026](https://www.bursamalaysia.com/sites/5d809dcf39fba22790cad230/assets/6982be74cd34aa4b6e928dd6/BMIS_Price_List_USD_-_2026.pdf) (search summary only)
