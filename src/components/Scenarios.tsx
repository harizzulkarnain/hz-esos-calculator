import { useState } from 'react';
import {
  ValidationError,
  estimateForGrant,
  formatPrice,
  formatRM,
  priceSensitivity,
  type ExerciseEstimate,
} from '../engine';
import { parseUnits, type Model } from '../model/model';
import { ScenarioChart, SensitivityChart } from './charts';
import { Card, Empty, Field, units } from './ui';
import { Warnings, whyNoResult } from './Overview';

const NAMES = ['A', 'B', 'C', 'D'] as const;
const STEPS = [-10, -5, 0, 5, 10, 20];
const signed = (n: number) => (n > 0 ? `+${n}%` : n < 0 ? `−${-n}%` : 'No change');

export function Scenarios({
  model,
  quantities,
  setQuantities,
}: {
  model: Model;
  quantities: string[];
  setQuantities: (q: string[]) => void;
}) {
  const [change, setChange] = useState(0);
  const { scenario, balance, hasIncome, estimate } = model;
  if (!scenario || !balance) return <Empty>{whyNoResult(model)}</Empty>;

  const results = NAMES.map((name, i) => {
    try {
      const count = i === 3 ? balance.available : parseUnits(quantities[i]!, 'units');
      return {
        name,
        error: undefined,
        estimate: count === null ? null : estimateForGrant(scenario, count),
      };
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      return {
        name,
        estimate: null,
        error: error.message.startsWith('You can') ? 'More than available' : error.message,
      };
    }
  });
  const valid = results.filter(
    (r): r is typeof r & { estimate: ExerciseEstimate } => r.estimate !== null,
  );

  const rows: { label: string; value: (e: ExerciseEstimate) => string; strong?: boolean }[] = [
    { label: 'Exercise price', value: (e) => formatPrice(e.exercisePrice) },
    { label: 'Share price', value: (e) => formatPrice(e.marketPrice) },
    { label: 'Exercise cost', value: (e) => formatRM(e.exerciseCost) },
    { label: 'Market value', value: (e) => formatRM(e.marketValue) },
    { label: 'Gross gain', value: (e) => formatRM(e.grossGain) },
    { label: 'Estimated extra tax', value: (e) => (hasIncome ? formatRM(e.tax.incrementalTax) : '—') },
    { label: 'Net benefit', value: (e) => (hasIncome ? formatRM(e.netBenefit) : '—'), strong: true },
  ];

  const sensitivity =
    estimate && estimate.units > 0
      ? priceSensitivity(scenario, estimate.units, [...new Set([...STEPS, change])].sort((a, b) => a - b))
      : null;
  const chosen = sensitivity?.find((s) => s.changePercent === change)?.estimate;

  return (
    <div className="space-y-5">
      <Card title="Compare quantities" note="Change A, B and C. D is always everything you have available.">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {results.map((r, i) =>
            i === 3 ? (
              <div key={r.name}>
                <p className="text-sm font-medium">Scenario D</p>
                <p className="mt-1 flex h-11 items-center rounded-md bg-page px-3 tabular-nums">
                  {units(balance.available)}
                </p>
                <p className="mt-1 text-sm text-ink-soft">All available</p>
              </div>
            ) : (
              <Field
                key={r.name}
                label={`Scenario ${r.name}`}
                value={quantities[i]!}
                onChange={(v) => setQuantities(quantities.map((q, j) => (j === i ? v : q)))}
                error={r.error}
              />
            ),
          )}
        </div>
        {valid.length > 0 && (
          <>
            <div className="mt-6">
              <ScenarioChart scenarios={valid} showTax={hasIncome} />
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead>
                  <tr className="border-b border-line text-right">
                    <th className="sticky left-0 bg-white py-2 pr-3 text-left font-medium text-ink-soft">Options exercised</th>
                    {valid.map((r) => (
                      <th key={r.name} className="py-2 pl-3 font-semibold tabular-nums">
                        {r.name}: {units(r.estimate.units)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.label}
                      className={`border-b border-line last:border-0 ${row.strong ? 'font-semibold' : ''}`}
                    >
                      <th className="sticky left-0 bg-white py-2 pr-3 text-left font-[inherit]">{row.label}</th>
                      {valid.map((r) => (
                        <td key={r.name} className="py-2 pl-3 text-right tabular-nums">
                          {row.value(r.estimate)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {!hasIncome && (
          <p className="mt-3 text-sm text-ink-soft">Enter your annual salary to include tax.</p>
        )}
      </Card>

      <Card
        title="If the share price changes"
        note={estimate ? `For the ${units(estimate.units)} options in your plan.` : undefined}
      >
        {sensitivity && chosen && estimate ? (
          <>
            <label htmlFor="change" className="block text-sm font-medium">
              Share price change: {signed(change)}, to RM{chosen.marketPrice.toFixed(3)}
            </label>
            <input
              id="change"
              type="range"
              min={-30}
              max={50}
              step={1}
              value={change}
              onChange={(e) => setChange(Number(e.target.value))}
              className="h-11 w-full accent-brand-deep"
            />
            <p className="text-sm" aria-live="polite">
              {hasIncome ? 'Net benefit' : 'Gross gain'}:{' '}
              <strong data-testid="what-if">
                {formatRM(hasIncome ? chosen.netBenefit : chosen.grossGain)}
              </strong>
            </p>
            <div className="mt-4">
              <SensitivityChart
                points={sensitivity.map((s) => ({ price: s.estimate.marketPrice, estimate: s.estimate }))}
                showNet={hasIncome}
                currentPrice={estimate.marketPrice}
              />
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[32rem] text-sm">
                <thead>
                  <tr className="border-b border-line text-right text-ink-soft">
                    <th className="py-2 text-left font-medium">Price change</th>
                    <th className="py-2 font-medium">Share price</th>
                    <th className="py-2 font-medium">Gross gain</th>
                    <th className="py-2 font-medium">Extra tax</th>
                    <th className="py-2 font-medium">Net benefit</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {sensitivity.map(({ changePercent, estimate: s }) => (
                    <tr
                      key={changePercent}
                      className={`border-b border-line text-right last:border-0 ${changePercent === change ? 'bg-brand-wash' : ''}`}
                    >
                      <th className="py-2 pl-2 text-left font-medium">{signed(changePercent)}</th>
                      <td className="py-2">RM{s.marketPrice.toFixed(3)}</td>
                      <td className="py-2">{formatRM(s.grossGain)}</td>
                      <td className="py-2">{hasIncome ? formatRM(s.tax.incrementalTax) : '—'}</td>
                      <td className="py-2 pr-2">{hasIncome ? formatRM(s.netBenefit) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <Empty>Enter the number of options to exercise to see this.</Empty>
        )}
      </Card>
      <Warnings model={model} />
    </div>
  );
}
