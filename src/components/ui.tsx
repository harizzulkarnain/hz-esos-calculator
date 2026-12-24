import { useId, type ReactNode } from 'react';

export const units = (n: number) => n.toLocaleString('en-US');

export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

export function Card({
  title,
  note,
  children,
  className = '',
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-lg border border-line bg-white p-5 ${className}`}>
      <h2 className="text-base font-semibold">{title}</h2>
      {note && <p className="mt-1 text-sm text-ink-soft">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Field({
  label,
  value,
  onChange,
  error,
  hint,
  prefix,
  type = 'text',
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  hint?: ReactNode;
  prefix?: string;
  type?: 'text' | 'date';
  placeholder?: string;
}) {
  const id = useId();
  const described = error || hint ? `${id}-note` : undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div
        className={`mt-1 flex items-center rounded-md border bg-white focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand-deep ${error ? 'border-red-700' : 'border-grey'}`}
      >
        {prefix && <span className="pl-3 text-sm text-ink-soft">{prefix}</span>}
        <input
          id={id}
          type={type}
          inputMode={type === 'text' ? 'decimal' : undefined}
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
          className="h-11 w-full min-w-0 bg-transparent px-3 text-base tabular-nums outline-none placeholder:text-ink-soft/60"
        />
      </div>
      {(error || hint) && (
        <p id={described} className={`mt-1 text-sm ${error ? 'text-red-700' : 'text-ink-soft'}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function Stat({
  label,
  value,
  note,
  strong,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className={`mt-0.5 font-semibold ${strong ? 'text-2xl' : 'text-lg'}`}>{value}</dd>
      {note && <dd className="text-sm text-ink-soft">{note}</dd>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md bg-page p-4 text-sm text-ink-soft">{children}</p>;
}

export const buttonClass =
  'min-h-11 rounded-md border border-grey bg-white px-4 text-sm font-medium hover:border-ink disabled:cursor-not-allowed disabled:opacity-50';
