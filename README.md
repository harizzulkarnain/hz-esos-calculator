# ESOS Exercise Calculator

Estimates the cost, gain and Malaysian income tax of exercising employee share options (MCEMENT and YTL).

It is an independent planning tool, not an official YTL or LHDN computation.

- Methodology and sources: [docs/METHODOLOGY.md](docs/METHODOLOGY.md)
- Status: **Phase 2, calculation engine**. There is no user interface yet.

| Folder | Purpose |
|---|---|
| `src/engine/esos` | Cost, gain, net benefit, scenarios, price sensitivity |
| `src/engine/tax-my` | Taxable benefit and resident income tax, YA 2023 to 2027 |
| `src/engine/vesting` | Vesting, exercised balance, moratorium, expiry |
| `src/engine/market-price` | Price provider interface and manual override |
| `src/data/grants.ts` | Published grant terms, with their verification status |

```bash
npm ci
npm run check
```

This repository must not contain employee names, allocations, salaries or tax figures.
