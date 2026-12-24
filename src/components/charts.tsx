import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatRM, toDecimal, type Decimal, type ExerciseEstimate } from '../engine';
import { units } from './ui';

const INK_SOFT = '#636363';
const LINE = '#e3e3e3';
const VALUE = '#0091c7';
const TAX = '#c2570c';
const tick = { fill: INK_SOFT, fontSize: 12 };

const compactRM = (n: number) => {
  const abs = Math.abs(n);
  const text =
    abs >= 1e6
      ? `${+(abs / 1e6).toFixed(1)}M`
      : abs >= 1e4
        ? `${+(abs / 1e3).toFixed(1)}K`
        : abs.toLocaleString('en-US');
  return `${n < 0 ? '-' : ''}RM${text}`;
};

/** Plotting is the only place where decimals become floating-point numbers. */
const plot = (d: Decimal) => d.toDecimalPlaces(2).toNumber();
const tooltipRM = (v: unknown) => formatRM(toDecimal(Number(v), 'value'));

/** Horizontal bars on one scale, each labelled with its value. */
export function CompareBars({
  rows,
}: {
  rows: { label: string; value: Decimal; tone: 'neutral' | 'value' | 'tax' }[];
}) {
  const max = Math.max(...rows.map((r) => plot(r.value)), 0.01);
  const tones = { neutral: 'bg-grey', value: 'bg-value', tax: 'bg-tax' };
  return (
    <dl className="space-y-3">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="flex justify-between gap-3 text-sm">
            <dt>{r.label}</dt>
            <dd className="font-semibold tabular-nums">{formatRM(r.value)}</dd>
          </div>
          <div className="mt-1 h-5" aria-hidden>
            <div
              className={`h-full rounded-r transition-[width] ${tones[r.tone]}`}
              style={{ width: `${(Math.max(0, plot(r.value)) / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </dl>
  );
}

const tooltipStyle = {
  contentStyle: { borderRadius: 6, borderColor: LINE, fontSize: 13, color: '#3c3c3c' },
  itemStyle: { color: '#3c3c3c' },
};

export function SensitivityChart({
  points,
  showNet,
  currentPrice,
}: {
  points: { price: Decimal; estimate: ExerciseEstimate }[];
  showNet: boolean;
  currentPrice: Decimal;
}) {
  const data = points.map((p) => ({
    price: p.price.toNumber(),
    gross: plot(p.estimate.grossGain),
    net: plot(p.estimate.netBenefit),
  }));
  return (
    <div
      className="h-72"
      role="img"
      aria-label="Gain at different share prices. The same figures are in the table."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 24, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid stroke={LINE} vertical={false} />
          <XAxis
            dataKey="price"
            type="number"
            domain={['dataMin', 'dataMax']}
            ticks={data.map((d) => d.price)}
            tickFormatter={(v: number) => v.toFixed(2)}
            tick={tick}
            stroke={LINE}
          />
          <YAxis tickFormatter={compactRM} tick={tick} stroke={LINE} width={68} />
          <Tooltip
            {...tooltipStyle}
            formatter={tooltipRM}
            labelFormatter={(v) => `Share price RM${Number(v).toFixed(3)}`}
          />
          {showNet && <Legend itemSorter={null} formatter={(t) => <span className="text-sm text-ink">{t}</span>} />}
          <ReferenceLine y={0} stroke={INK_SOFT} />
          <ReferenceLine
            x={currentPrice.toNumber()}
            stroke={INK_SOFT}
            strokeWidth={1.5}
            strokeDasharray="6 4"
            label={{
              value: `Your price RM${currentPrice.toFixed(2)}`,
              position: 'top',
              fill: INK_SOFT,
              fontSize: 12,
            }}
          />
          <Line
            dataKey="gross"
            name="Gross gain"
            stroke={showNet ? '#8a8a8a' : VALUE}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
          {showNet && (
            <Line
              dataKey="net"
              name="After estimated tax"
              stroke={VALUE}
              strokeWidth={2}
              dot={{ r: 4, fill: VALUE, stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ScenarioChart({
  scenarios,
  showTax,
}: {
  scenarios: { name: string; estimate: ExerciseEstimate }[];
  showTax: boolean;
}) {
  const data = scenarios.map(({ name, estimate }) => ({
    name,
    title: `Scenario ${name}: ${units(estimate.units)} options`,
    net: plot(showTax ? estimate.netBenefit : estimate.grossGain),
    tax: plot(estimate.tax.incrementalTax),
  }));
  return (
    <div
      className="h-72"
      role="img"
      aria-label="Gain for each scenario. The same figures are in the table."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 4 }} stackOffset="sign">
          <CartesianGrid stroke={LINE} vertical={false} />
          <XAxis dataKey="name" tick={tick} stroke={LINE} interval={0} />
          <YAxis tickFormatter={compactRM} tick={tick} stroke={LINE} width={68} />
          <Tooltip {...tooltipStyle} formatter={tooltipRM}
            labelFormatter={(_, items) => String(items[0]?.payload?.title ?? '')}
            cursor={{ fill: '#f6f7f8' }}
          />
          {showTax && <Legend itemSorter={null} formatter={(t) => <span className="text-sm text-ink">{t}</span>} />}
          <ReferenceLine y={0} stroke={INK_SOFT} />
          <Bar
            dataKey="net"
            name={showTax ? 'Net benefit' : 'Gross gain'}
            stackId="gain"
            fill={VALUE}
            stroke="#fff"
            strokeWidth={2}
            barSize={24}
            radius={showTax ? 0 : [4, 4, 0, 0]}
            isAnimationActive={false}
          />
          {showTax && (
            <Bar
              dataKey="tax"
              name="Estimated extra tax"
              stackId="gain"
              fill={TAX}
              stroke="#fff"
              strokeWidth={2}
              barSize={24}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
