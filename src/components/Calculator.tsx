'use client';

import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { buildModel, emptyForm, exampleForm, todayInMalaysia, type FormState } from '../model/model';
import { InputsPanel, type SetField } from './InputsPanel';
import { Overview } from './Overview';
import { Scenarios } from './Scenarios';
import { TaxView } from './TaxView';
import { VestingView } from './VestingView';

const TABS = [
  { id: 'details', label: 'Details' },
  { id: 'overview', label: 'Overview' },
  { id: 'scenarios', label: 'Scenarios' },
  { id: 'tax', label: 'Tax' },
  { id: 'vesting', label: 'Vesting' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export default function Calculator() {
  const [today] = useState(() => todayInMalaysia());
  const [form, setForm] = useState<FormState>(() => emptyForm(today));
  const [isExample, setIsExample] = useState(false);
  const [quantities, setQuantities] = useState(['1,000', '5,000', '10,000']);
  // "details" is a tab on small screens only. Wide screens show it beside the overview.
  const [tab, setTab] = useState<TabId>('details');
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const model = useMemo(() => buildModel(form), [form]);

  const set: SetField = (field, value) => {
    setForm((f) => ({
      ...f,
      [field]: value,
      // A share price or vesting value belongs to one grant and must not carry over.
      ...(field === 'grantId'
        ? { marketPrice: '', vestingValue: '', dayHigh: '', dayLow: '', exercises: [], sold: '' }
        : {}),
    }));
  };
  const reset = (next: FormState, example: boolean) => {
    setForm(next);
    setIsExample(example);
    if (example && tab === 'details') setTab('overview');
  };
  const onTabKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const visible = TABS.filter((t) => tabRefs.current[t.id]?.offsetParent);
    const at = visible.findIndex((t) => tabRefs.current[t.id] === document.activeElement);
    const next = visible[(at + step + visible.length) % visible.length]!;
    setTab(next.id);
    tabRefs.current[next.id]?.focus();
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-line border-t-4 border-t-brand bg-white">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
          <h1 className="text-xl font-semibold sm:text-2xl">ESOS Exercise Calculator</h1>
          <p className="mt-1 text-sm text-ink-soft">
            For MCEMENT and YTL employees. An independent planning tool.
          </p>
        </div>
        <nav aria-label="Calculator sections" className="mx-auto max-w-7xl overflow-x-auto px-2 sm:px-4">
          <div role="tablist" className="flex" onKeyDown={onTabKey}>
            {TABS.map((t) => {
              const active = tab === t.id;
              // On wide screens the overview is what "details" shows.
              const wideActive = t.id === 'overview' && tab === 'details';
              return (
                <button
                  key={t.id}
                  ref={(el) => {
                    tabRefs.current[t.id] = el;
                  }}
                  role="tab"
                  id={`tab-${t.id}`}
                  aria-selected={active || wideActive}
                  aria-controls="results"
                  onClick={() => setTab(t.id)}
                  className={`min-h-12 shrink-0 border-b-3 px-2.5 text-sm font-medium whitespace-nowrap sm:px-4 ${
                    t.id === 'details' ? 'lg:hidden' : ''
                  } ${
                    active
                      ? 'border-brand text-ink'
                      : wideActive
                        ? 'border-transparent text-ink-soft lg:border-brand lg:text-ink'
                        : 'border-transparent text-ink-soft hover:text-ink'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <aside className={tab === 'details' ? '' : 'hidden lg:block'}>
          <InputsPanel
            form={form}
            model={model}
            set={set}
            onExample={() => reset(exampleForm(today), true)}
            onClear={() => reset(emptyForm(today), false)}
          />
        </aside>
        <main id="results" className={`min-w-0 ${tab === 'details' ? 'hidden lg:block' : ''}`}>
          {isExample && (
            <p className="mb-5 rounded-lg bg-brand-wash p-4 text-sm">
              <strong>Example figures.</strong> The share prices, options and salary are invented. Choose
              &ldquo;Clear all&rdquo; to enter your own.
            </p>
          )}
          <div role="tabpanel" aria-labelledby={`tab-${tab === 'details' ? 'overview' : tab}`}>
          {(tab === 'overview' || tab === 'details') && <Overview model={model} />}
          {tab === 'scenarios' && (
            <Scenarios model={model} quantities={quantities} setQuantities={setQuantities} />
          )}
          {tab === 'tax' && <TaxView model={model} hasPcb={form.taxPaid.trim() !== ''} />}
          {tab === 'vesting' && <VestingView model={model} today={today} />}
          </div>
        </main>
      </div>

      <footer className="border-t border-line bg-white">
        <p className="mx-auto max-w-7xl px-4 py-5 text-sm text-ink-soft sm:px-6">
          Estimates only. This is not an official YTL, LHDN or Bursa Malaysia computation, an exercise
          instruction or financial advice. Confirm your balance with HR and your tax with LHDN or a tax agent.
        </p>
      </footer>
    </div>
  );
}
