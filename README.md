# ESOS Exercise Calculator

Estimates the cost, gain and Malaysian income tax of exercising employee share options (MCEMENT and YTL).

It is an independent planning tool, not an official YTL or LHDN computation.

- Methodology and sources: [docs/METHODOLOGY.md](docs/METHODOLOGY.md)
- Status: **Phase 3, calculator interface**. No login, database, live prices or PDF export yet.
- Privacy: everything is calculated in the browser. Nothing entered is saved or sent.

| Folder | Purpose |
|---|---|
| `src/app`, `src/components` | Pages, forms and charts |
| `src/model` | Turns what the user types into engine inputs and results |
| `src/engine/esos` | Cost, gain, net benefit, scenarios, price sensitivity |
| `src/engine/tax-my` | Taxable benefit and resident income tax, YA 2023 to 2027 |
| `src/engine/vesting` | Vesting, exercised balance, moratorium, expiry |
| `src/engine/market-price` | Price provider interface and manual override |
| `src/data/grants.ts` | Published grant terms, with their verification status |

Run it at http://localhost:3000:

```bash
npm ci
npm run dev
```

Run the type check and tests:

```bash
npm run check
```

This repository must not contain employee names, allocations, salaries or tax figures.
