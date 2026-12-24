import { useState } from 'react';
import { calculateSale, formatPrice, formatRM } from '../engine';
import type { FormField, Model, ModelWarning } from '../model/model';
import { CompareBars } from './charts';
import { Card, Empty, Field, Stat, longDate, units } from './ui';

const MISSING: Partial<Record<FormField, string>> = {
  allocation: 'your total options',
  marketPrice: 'a share price',
  units: 'the number of options to exercise',
};

export function warningText(code: ModelWarning, model: Model): string {
  const vesting = longDate(model.grant.vesting[0]!.exercisableFrom);
  switch (code) {
    case 'BELOW_EXERCISE_PRICE':
      return 'The share price is below your exercise price. Exercising now would cost more than the shares are worth.';
    case 'TAX_MAY_BE_OVERSTATED':
      return `Your tax may be lower than shown. LHDN uses the lower of the share value on ${vesting} and on the exercise date. Add the ${vesting} value under "Improve the tax estimate".`;
    case 'TAX_VALUE_IS_CURRENT_PRICE':
      return 'Tax uses the share price you entered. LHDN uses the average of the high and low on the day you exercise.';
    case 'TAX_YEAR_PROVISIONAL':
      return `Tax rates for YA ${model.taxTable?.yearOfAssessment} are provisional. They have not been checked against the gazetted Act.`;
    case 'TAX_YEAR_PROJECTED':
      return `No tax rates are published for YA ${model.taxTable?.yearOfAssessment}. This uses the provisional YA ${model.projectedFrom} rates.`;
    case 'EXCEEDS_AVAILABLE':
      return 'This is more than your available balance. An administrator exception is active.';
    case 'GRANT_UNVERIFIED':
      return 'The terms of this grant come from press reports. Check the price and dates against your offer letter.';
  }
}

export function Warnings({ model }: { model: Model }) {
  if (model.warnings.length === 0) return null;
  return (
    <section aria-label="Check these points" className="rounded-lg border border-amber-300 bg-amber-50 p-4">
      <h2 className="text-sm font-semibold">Check these points</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {model.warnings.map((w) => (
          <li key={w}>{warningText(w, model)}</li>
        ))}
      </ul>
    </section>
  );
}

export function whyNoResult(model: Model): string {
  if (Object.keys(model.errors).length > 0) return 'Correct the highlighted entries to see a result.';
  const list = model.missing.map((f) => MISSING[f]).filter(Boolean);
  return `Enter ${list.join(' and ').replace(/ and (?=.* and )/g, ', ')} to see your result.`;
}

export function Overview({ model }: { model: Model }) {
  const { estimate: e, balance, balanceAfter, hasIncome, grant } = model;
  const [costs, setCosts] = useState('');

  const portfolio = (
    <Card title="Your options" note={`${grant.name}`}>
      {balance ? (
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Granted" value={units(balance.granted)} />
          <Stat label="Exercisable so far" value={units(balance.vested)} />
          <Stat label="Exercised" value={units(balance.exercised)} />
          <Stat label="Available" value={units(balance.available)} />
        </dl>
      ) : (
        <Empty>Enter your total options to see your balance.</Empty>
      )}
    </Card>
  );

  if (!e) {
    return (
      <div className="space-y-5">
        <Empty>{whyNoResult(model)}</Empty>
        {portfolio}
      </div>
    );
  }

  const tax = e.tax.incrementalTax;
  const sellable = Math.min(e.units, balanceAfter?.sharesFreeToSell ?? 0);
  const costsValid = /^\d*(\.\d+)?$/.test(costs.trim().replaceAll(',', ''));
  const sale = calculateSale({
    unitsSold: sellable,
    salePrice: e.marketPrice,
    sellingCosts: costsValid ? costs.trim().replaceAll(',', '') || 0 : 0,
    estimate: e,
  });
  const loss = e.grossGain.isNegative();

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-line border-t-4 border-t-brand bg-white p-5">
        <p className="text-sm text-ink-soft">
          {hasIncome ? 'Estimated net benefit' : 'Gross gain, before tax'} from exercising{' '}
          {units(e.units)} options
        </p>
        <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl" data-testid="headline">
          {formatRM(hasIncome ? e.netBenefit : e.grossGain)}
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          {hasIncome
            ? 'A paper value until you sell the shares.'
            : 'Enter your annual salary to include tax.'}
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 border-t border-line pt-5 md:grid-cols-3">
          <Stat label="Exercise cost" value={formatRM(e.exerciseCost)} note={`At ${formatPrice(e.exercisePrice)} each`} />
          <Stat label="Market value" value={formatRM(e.marketValue)} note={`At ${formatPrice(e.marketPrice)} each`} />
          <Stat
            label="Gross gain"
            value={formatRM(e.grossGain)}
            note={e.returnOnCostPercent && `${e.returnOnCostPercent.toFixed(1)}% of cost`}
          />
          <Stat
            label="Estimated extra tax"
            value={hasIncome ? formatRM(tax) : '—'}
            note={
              hasIncome && e.tax.effectiveRatePercent
                ? `${e.tax.effectiveRatePercent.toFixed(1)}% of the taxable benefit`
                : undefined
            }
          />
          <Stat
            label="Cash to exercise and hold"
            value={hasIncome ? formatRM(e.cashToExerciseAndHold) : formatRM(e.exerciseCost)}
            note={hasIncome ? 'Cost plus extra tax' : 'Before tax'}
          />
          <Stat
            label="Shares held afterwards"
            value={balanceAfter ? units(balanceAfter.sharesHeld) : '—'}
            note={balanceAfter ? `${units(balanceAfter.sharesFreeToSell)} free to sell` : undefined}
          />
        </dl>
      </section>

      <Warnings model={model} />

      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Cost and market value">
          <CompareBars
            rows={[
              { label: 'Exercise cost', value: e.exerciseCost, tone: 'neutral' },
              { label: 'Market value', value: e.marketValue, tone: 'value' },
            ]}
          />
        </Card>
        <Card title="Gain and tax">
          {loss ? (
            <Empty>There is no gain at this share price.</Empty>
          ) : hasIncome ? (
            <CompareBars
              rows={[
                { label: 'Gross gain', value: e.grossGain, tone: 'neutral' },
                { label: 'Estimated extra tax', value: tax, tone: 'tax' },
                { label: 'Net benefit', value: e.netBenefit, tone: 'value' },
              ]}
            />
          ) : (
            <Empty>Enter your annual salary to compare the gain with tax.</Empty>
          )}
        </Card>
      </div>

      {portfolio}

      <Card title="Can you sell straight away?">
        <p className="text-sm">
          {sellable === 0
            ? 'None of these shares can be sold on the exercise date because of the sale restriction. You would need the full cash amount yourself.'
            : sellable === e.units
              ? `All ${units(e.units)} shares from this exercise can be sold on the exercise date.`
              : `Only ${units(sellable)} of these ${units(e.units)} shares can be sold on the exercise date. The rest stay restricted.`}
        </p>
        {sellable > 0 && (
          <div className="mt-4 grid items-start gap-4 sm:grid-cols-2">
            <Field
              label="Brokerage and other selling costs"
              prefix="RM"
              value={costs}
              onChange={setCosts}
              error={costsValid ? undefined : 'Enter a number, for example 150.'}
              hint="Ask your broker. Not estimated here."
            />
            <dl>
              <Stat
                label={`Net cash if you sell those ${units(sellable)}`}
                value={formatRM(hasIncome ? sale.netCash : sale.netCash.plus(tax))}
                note={`Sale proceeds, less exercise cost${hasIncome ? ' and extra tax' : ', before tax'}`}
              />
            </dl>
          </div>
        )}
        <p className="mt-4 text-sm text-ink-soft">
          How the restriction applies to a partial exercise is our reading of the annual report.
          Confirm it with HR before you rely on it.
        </p>
      </Card>

      {hasIncome && (
        <details className="rounded-lg border border-line bg-white p-5">
          <summary className="cursor-pointer font-semibold">How each figure is calculated</summary>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-ink-soft">
                  <th className="py-2 pr-4 font-medium">Item</th>
                  <th className="py-2 pr-4 font-medium">Calculation</th>
                  <th className="py-2 text-right font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {e.steps.map((s) => (
                  <tr key={s.label} className="border-b border-line last:border-0">
                    <th className="py-2 pr-4 text-left font-medium">{s.label}</th>
                    <td className="py-2 pr-4 text-ink-soft">{s.formula}</td>
                    <td className="py-2 text-right font-medium tabular-nums">{s.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
