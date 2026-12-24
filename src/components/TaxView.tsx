import type { ReactNode } from 'react';
import { formatRM, type TaxComputation } from '../engine';
import type { Model } from '../model/model';
import { Card, Empty, Stat, longDate, units } from './ui';
import { Warnings, whyNoResult } from './Overview';

const PR = 'https://www.hasil.gov.my/wp-content/uploads/PR11_2012.pdf';
const link = 'text-brand-deep underline underline-offset-2';

export function TaxView({ model, hasPcb }: { model: Model; hasPcb: boolean }) {
  const { estimate: e, hasIncome, taxTable } = model;
  if (!e) return <Empty>{whyNoResult(model)}</Empty>;
  const t = e.tax;

  return (
    <div className="space-y-5">
      {hasIncome && taxTable ? (
        <>
          <Card
            title={`Extra income tax from ESOS, YA ${t.yearOfAssessment}`}
            note="The extra tax is the difference between the two columns. It is not the whole benefit, and not a flat rate."
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[26rem] text-sm">
                <thead>
                  <tr className="border-b border-line text-right text-ink-soft">
                    <th />
                    <th className="py-2 font-medium">Without ESOS</th>
                    <th className="py-2 font-medium">With ESOS</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  <Row label="Employment income" a={formatRM(t.employmentIncome)} b={formatRM(t.employmentIncome)} />
                  <Row label="Taxable ESOS benefit" a={formatRM(t.employmentIncome.times(0))} b={formatRM(e.taxableBenefit.total)} />
                  <Row label="Reliefs" a={`−${formatRM(t.totalReliefs)}`} b={`−${formatRM(t.totalReliefs)}`} />
                  <Row
                    label="Chargeable income"
                    a={formatRM(t.withoutEsos.chargeableIncome)}
                    b={formatRM(t.withEsos.chargeableIncome)}
                  />
                  <Row label="Income tax" a={formatRM(t.withoutEsos.tax)} b={formatRM(t.withEsos.tax)} strong />
                </tbody>
              </table>
            </div>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <Stat label="Estimated extra tax" value={formatRM(t.incrementalTax)} strong />
              {hasPcb && (
              <Stat
                label={t.balanceOfTax.isNegative() ? 'Possible refund after PCB' : 'Tax still to pay after PCB'}
                value={formatRM(t.balanceOfTax.abs())}
                strong
              />
              )}
            </dl>
          </Card>
          <Bands title="Tax by band, with ESOS" tax={t.withEsos} />
        </>
      ) : (
        <Empty>Enter a valid annual salary to estimate tax.</Empty>
      )}

      <Warnings model={model} />

      <Card title="Five different amounts" note="These are easy to mix up. Only the second is taxed as employment income.">
        <dl className="space-y-3 text-sm">
          <Term name="1. Exercise cost" value={formatRM(e.exerciseCost)}>
            What you pay the company for the shares.
          </Term>
          <Term name="2. Taxable ESOS benefit" value={formatRM(e.taxableBenefit.total)}>
            The lower of the share value on {longDate(model.grant.vesting[0]!.exercisableFrom)} and on the
            exercise date, less what you paid. Taxed in the year you exercise, even if you keep the shares.
          </Term>
          <Term name="3. Unrealised gain" value={formatRM(e.grossGain)}>
            Market value less exercise cost. It moves with the share price until you sell.
          </Term>
          <Term name="4. Later gain or loss on sale" value="Unknown">
            Price changes after you exercise do not change your employment income. Secondary sources say
            individuals pay no capital gains tax on Bursa-listed shares. Frequent traders should get advice.
          </Term>
          <Term name="5. Cash received" value={formatRM(e.marketValue)}>
            Only when you sell, before brokerage. The figure assumes you sell all {units(e.units)} shares at
            today&rsquo;s entered price.
          </Term>
        </dl>
      </Card>

      <Card title="Paying and reporting the tax">
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li>
            By default the tax is deducted through PCB in the month you exercise. You can ask to spread it over
            up to 12 months.
          </li>
          <li>
            To pay it yourself with your annual return, you must tell your employer <strong>in writing when you
            exercise</strong>.
          </li>
          <li>Your employer reports the benefit in your Form EA for the year you exercise.</li>
          <li>
            EPF and SOCSO: we found no official statement. Law-firm commentary says share options are not EPF
            wages. Check with payroll.
          </li>
        </ul>
      </Card>

      <Card title="Sources and assumptions">
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li>
            <a className={link} href={PR} target="_blank" rel="noreferrer">
              LHDN Public Ruling No. 11/2012, Employee Share Scheme Benefit
            </a>
            , 13 December 2012: paragraphs 5.5.1 (market value), 6.2 (when and how much is taxed), 6.4 (later
            price changes), 8 and 9 (payment and reporting).
          </li>
          {taxTable?.sources.map((s) => (
            <li key={s.url}>
              <a className={link} href={s.url} target="_blank" rel="noreferrer">
                {s.title}
              </a>
            </li>
          ))}
          <li>
            Assumes you are a Malaysian tax resident, assessed separately, with employment income only. Zakat
            and the spouse rebate are not included.
          </li>
          <li>No discount is applied for the sale restriction. The ruling does not mention one.</li>
        </ul>
      </Card>
    </div>
  );
}

function Row({ label, a, b, strong }: { label: string; a: string; b: string; strong?: boolean }) {
  return (
    <tr className={`border-b border-line text-right last:border-0 ${strong ? 'font-semibold' : ''}`}>
      <th className="py-2 pr-3 text-left font-[inherit]">{label}</th>
      <td className="py-2 pl-3">{a}</td>
      <td className="py-2 pl-3">{b}</td>
    </tr>
  );
}

function Term({ name, value, children }: { name: string; value: string; children: ReactNode }) {
  return (
    <div className="border-b border-line pb-3 last:border-0 last:pb-0">
      <dt className="flex justify-between gap-4 font-semibold">
        <span>{name}</span>
        <span className="tabular-nums">{value}</span>
      </dt>
      <dd className="mt-1 max-w-prose text-ink-soft">{children}</dd>
    </div>
  );
}

function Bands({ title, tax }: { title: string; tax: TaxComputation }) {
  return (
    <details className="rounded-lg border border-line bg-white p-5">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[26rem] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-line text-right text-ink-soft">
              <th className="py-2 text-left font-medium">Chargeable income</th>
              <th className="py-2 font-medium">Amount in band</th>
              <th className="py-2 font-medium">Rate</th>
              <th className="py-2 font-medium">Tax</th>
            </tr>
          </thead>
          <tbody>
            {tax.bands.map((b) => (
              <tr key={b.from} className="border-b border-line text-right">
                <th className="py-2 text-left font-normal">
                  {b.upTo === null
                    ? `Above RM${units(b.from)}`
                    : `RM${units(b.from === 0 ? 0 : b.from + 1)} – ${units(b.upTo)}`}
                </th>
                <td className="py-2">{formatRM(b.taxedAmount)}</td>
                <td className="py-2">{b.ratePercent}%</td>
                <td className="py-2">{formatRM(b.tax)}</td>
              </tr>
            ))}
            {!tax.rebate.isZero() && (
              <tr className="border-b border-line text-right">
                <th className="py-2 text-left font-normal" colSpan={3}>
                  Individual rebate
                </th>
                <td className="py-2">−{formatRM(tax.rebate)}</td>
              </tr>
            )}
            <tr className="text-right font-semibold">
              <th className="py-2 text-left" colSpan={3}>
                Total
              </th>
              <td className="py-2">{formatRM(tax.tax)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  );
}
