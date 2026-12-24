import type { Model } from '../model/model';
import { Card, Empty, Stat, longDate, units } from './ui';

export function VestingView({ model, today }: { model: Model; today: string }) {
  const { grant, balance } = model;
  const scenarioDate = balance?.asOf ?? today;
  const { moratorium } = grant;

  const events = [
    { date: grant.grantDate, title: 'Options granted', detail: '' },
    ...grant.vesting.map((v) => ({
      date: v.exercisableFrom,
      title: v.percent === 100 ? 'All options can be exercised' : `${v.percent}% more can be exercised`,
      detail: '',
    })),
    ...(moratorium.kind === 'schedule'
      ? moratorium.steps.map((s) => ({
          date: s.from,
          title: `${s.releasedPercent}% free to sell`,
          detail: balance
            ? `Up to ${units(calculateRelease(balance.granted, s.releasedPercent))} shares, counting any already sold`
            : '',
        }))
      : []),
    { date: grant.expiryDate, title: 'Last day to exercise', detail: 'Unexercised options lapse after this date' },
  ].sort((a, b) => a.date.localeCompare(b.date));
  const nextIndex = events.findIndex((e) => e.date > today);

  return (
    <div className="space-y-5">
      <Card title={`Balance on ${longDate(scenarioDate)}`} note="Before the exercise you are planning.">
        {balance ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4">
            <Stat label="Granted" value={units(balance.granted)} />
            <Stat label="Exercisable so far" value={units(balance.vested)} />
            <Stat label="Exercised" value={units(balance.exercised)} />
            <Stat label="Available to exercise" value={units(balance.available)} />
            <Stat label="Not yet exercisable" value={units(balance.unvested)} />
            <Stat label="Expired" value={units(balance.expired)} />
            <Stat label="Shares free to sell" value={units(balance.sharesFreeToSell)} />
            <Stat label="Shares restricted" value={units(balance.sharesRestricted)} />
          </dl>
        ) : (
          <Empty>Enter your total options to see your balance.</Empty>
        )}
      </Card>

      {moratorium.kind === 'schedule' && (
        <Card
          title="Share of your grant that is free to sell"
          note="This schedule limits selling, not exercising."
        >
          <ol className="space-y-3">
            {moratorium.steps.map((s) => {
              const done = s.from <= today;
              return (
                <li key={s.from} className="grid grid-cols-[6.5rem_1fr_3rem] items-center gap-3 text-sm">
                  <span className={done ? '' : 'text-ink-soft'}>{longDate(s.from)}</span>
                  <span className="h-5 rounded-r bg-page" aria-hidden>
                    <span
                      className={`block h-full rounded-r ${done ? 'bg-value' : 'bg-grey'}`}
                      style={{ width: `${s.releasedPercent}%` }}
                    />
                  </span>
                  <span className="text-right font-semibold tabular-nums">{s.releasedPercent}%</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span className="flex items-center gap-2">
              <i className="size-3 rounded-sm bg-value" aria-hidden /> Released
            </span>
            <span className="flex items-center gap-2">
              <i className="size-3 rounded-sm bg-grey" aria-hidden /> Still to come
            </span>
          </p>
        </Card>
      )}
      {moratorium.kind === 'months-after-exercise' && (
        <Card title="Sale restriction">
          <p className="text-sm">
            Under the scheme&rsquo;s standard terms, shares cannot be sold for {moratorium.months} months after
            each exercise. The company can set a different period, so check your offer letter.
          </p>
        </Card>
      )}

      <Card title="Timeline">
        <ol className="relative ml-2 border-l-2 border-line">
          {events.map((e, i) => {
            const past = e.date <= today;
            const next = i === nextIndex;
            return (
              <li key={`${e.date}-${e.title}`} className="relative pb-5 pl-6 last:pb-0">
                <span
                  aria-hidden
                  className={`absolute -left-[9px] top-1 size-4 rounded-full border-2 border-white ${past ? 'bg-value' : next ? 'bg-ink' : 'bg-grey'}`}
                />
                <p className="text-sm text-ink-soft">
                  {longDate(e.date)}
                  {next && <strong className="ml-2 text-ink">Next</strong>}
                </p>
                <p className="font-medium">{e.title}</p>
                {e.detail && <p className="text-sm text-ink-soft">{e.detail}</p>}
              </li>
            );
          })}
        </ol>
      </Card>

      {balance && balance.upcoming.length > 0 && (
        <Card title="Coming up for you" note="Based on the options you have already exercised.">
          <ul className="divide-y divide-line text-sm">
            {balance.upcoming.map((u) => (
              <li key={`${u.date}-${u.type}`} className="flex justify-between gap-4 py-2">
                <span>
                  {longDate(u.date)}: {u.type === 'vesting' ? 'options you can exercise' : 'shares released for sale'}
                </span>
                <span className="font-semibold tabular-nums">{units(u.units)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="About this grant">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            {grant.status === 'confirmed'
              ? 'Terms read from the company’s annual report.'
              : 'Terms not verified.'}
          </li>
          {grant.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

const calculateRelease = (granted: number, percent: number) => Math.floor((granted * percent) / 100);
