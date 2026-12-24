import type { FormField, FormState, Model } from '../model/model';
import { PUBLISHED_GRANTS } from '../data/grants';
import { exercisePriceOn } from '../engine';
import { Field, buttonClass, longDate, units } from './ui';

export type SetField = <K extends FormField>(field: K, value: FormState[K]) => void;

const Heading = ({ children }: { children: string }) => (
  <h2 className="text-base font-semibold">{children}</h2>
);

export function InputsPanel({
  form,
  model,
  set,
  onExample,
  onClear,
}: {
  form: FormState;
  model: Model;
  set: SetField;
  onExample: () => void;
  onClear: () => void;
}) {
  const { errors, balance, grant } = model;
  const text = (field: Exclude<FormField, 'exercises'>) => ({
    value: form[field],
    onChange: (value: string) => set(field, value),
    error: errors[field],
  });
  const vestingDate = grant.vesting[0]!.exercisableFrom;
  const currentPrice = grant.exercisePrices.at(-1)!.price;
  const max = balance?.available ?? 0;
  const planned = Math.min(Number(form.units.replaceAll(',', '')) || 0, max);

  return (
    <form
      className="space-y-7 rounded-lg border border-line bg-white p-5"
      onSubmit={(e) => e.preventDefault()}
      aria-label="Your details"
    >
      <section className="space-y-4">
        <Heading>Your grant</Heading>
        <div>
          <label htmlFor="grant" className="block text-sm font-medium">
            Company and grant date
          </label>
          <select
            id="grant"
            value={form.grantId}
            onChange={(e) => set('grantId', e.target.value)}
            className="mt-1 h-11 w-full rounded-md border border-grey bg-white px-2 text-base"
          >
            {PUBLISHED_GRANTS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-sm text-ink-soft">
            Exercise price RM{String(currentPrice)}. Exercisable from {longDate(vestingDate)} to{' '}
            {longDate(grant.expiryDate)}.
          </p>
        </div>
        <Field label="Total options granted to you" placeholder="From your offer letter" {...text('allocation')} />

        <fieldset>
          <legend className="text-sm font-medium">Options you already exercised</legend>
          <div className="mt-1 space-y-2">
            {form.exercises.map((e, i) => {
              const update = (change: Partial<typeof e>) =>
                set(
                  'exercises',
                  form.exercises.map((x) => (x.id === e.id ? { ...x, ...change } : x)),
                );
              return (
                <div key={e.id} className="flex gap-2">
                  <input
                    type="date"
                    aria-label={`Exercise ${i + 1} date`}
                    value={e.date}
                    onChange={(ev) => update({ date: ev.target.value })}
                    className="h-11 min-w-0 flex-1 rounded-md border border-grey px-2 text-sm"
                  />
                  <input
                    inputMode="numeric"
                    aria-label={`Exercise ${i + 1} units`}
                    placeholder="Units"
                    value={e.units}
                    onChange={(ev) => update({ units: ev.target.value })}
                    className="h-11 w-24 rounded-md border border-grey px-2 text-base tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label={`Remove exercise ${i + 1}`}
                    onClick={() => set('exercises', form.exercises.filter((x) => x.id !== e.id))}
                    className="h-11 w-11 shrink-0 rounded-md border border-grey text-lg hover:border-ink"
                  >
                    ×
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className={buttonClass}
              onClick={() =>
                set('exercises', [
                  ...form.exercises,
                  { id: Math.max(0, ...form.exercises.map((e) => e.id)) + 1, date: '', units: '' },
                ])
              }
            >
              Add a past exercise
            </button>
            {errors.exercises && (
              <p role="alert" className="text-sm text-red-700">
                {errors.exercises}
              </p>
            )}
          </div>
        </fieldset>
        {form.exercises.length > 0 && (
          <Field label="Shares already sold" placeholder="0" {...text('sold')} />
        )}
      </section>

      <section className="space-y-4">
        <Heading>Your plan</Heading>
        <Field
          label="Planned exercise date"
          type="date"
          {...text('exerciseDate')}
          hint={`Sets the assessment year: YA ${form.exerciseDate.slice(0, 4) || '—'}.`}
        />
        <div>
          <Field
            label="Options to exercise"
            placeholder="0"
            {...text('units')}
            hint={
              balance
                ? max > 0
                  ? `Up to ${units(max)} available on ${longDate(form.exerciseDate)}.`
                  : `None available on ${longDate(form.exerciseDate)}.`
                : 'Enter your grant first.'
            }
          />
          <div className="mt-2 flex items-center gap-3">
            <input
              type="range"
              aria-label="Options to exercise, slider"
              min={0}
              max={max}
              step={max >= 10_000 ? 100 : 1}
              value={planned}
              disabled={max === 0}
              onChange={(e) => set('units', units(Number(e.target.value)))}
              className="h-11 min-w-0 flex-1 accent-brand-deep"
            />
            <button
              type="button"
              className={buttonClass}
              disabled={max === 0}
              onClick={() => set('units', units(max))}
            >
              All
            </button>
          </div>
        </div>
        <Field
          label={`${grant.counter} share price`}
          prefix="RM"
          placeholder="Latest price"
          {...text('marketPrice')}
          hint="Enter it yourself. No live price feed is connected yet."
        />
        <p className="text-sm text-ink-soft">
          Exercise price on that date: RM{priceOn(model, form.exerciseDate)}
        </p>
      </section>

      <section className="space-y-4">
        <div>
          <Heading>Your income for the year</Heading>
          <p className="mt-1 text-sm text-ink-soft">
            Used only in this browser to estimate tax. Not saved and not sent anywhere.
          </p>
        </div>
        <Field label="Annual basic salary" prefix="RM" {...text('salary')} />
        <Field label="Monthly allowances" prefix="RM" {...text('allowances')} hint="Taxable allowances only." />
        <Field label="Annual bonus" prefix="RM" {...text('bonus')} />
        <Field
          label="Other taxable employment income"
          prefix="RM"
          {...text('otherIncome')}
          hint="Include any other ESOS benefit from the same year."
        />
        <Field
          label="Other tax reliefs"
          prefix="RM"
          {...text('reliefs')}
          hint={`EPF, spouse, children, lifestyle and so on. The RM${units(model.taxTable?.individualRelief ?? 9000)} individual relief is added for you.`}
        />
        <Field label="PCB paid or expected this year" prefix="RM" {...text('taxPaid')} />
      </section>

      <details className="group">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-brand-deep">
          Improve the tax estimate
        </summary>
        <div className="mt-2 space-y-4">
          <Field
            label={`Share value on ${longDate(vestingDate)}`}
            prefix="RM"
            {...text('vestingValue')}
            hint="The day's high and low, averaged. Payroll may have it. It can lower your tax."
          />
          <Field label="Day's high on the exercise date" prefix="RM" {...text('dayHigh')} />
          <Field label="Day's low on the exercise date" prefix="RM" {...text('dayLow')} />
        </div>
      </details>

      <div className="flex flex-wrap gap-2 border-t border-line pt-5">
        <button type="button" className={buttonClass} onClick={onExample}>
          Try an example
        </button>
        <button type="button" className={buttonClass} onClick={onClear}>
          Clear all
        </button>
      </div>
    </form>
  );
}

function priceOn(model: Model, date: string): string {
  try {
    return exercisePriceOn(model.grant, date).toString();
  } catch {
    return ' —';
  }
}
