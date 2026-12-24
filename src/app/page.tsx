'use client';

import dynamic from 'next/dynamic';

// Browser only: figures depend on today's date and must never be sent to the server.
const Calculator = dynamic(() => import('../components/Calculator'), {
  ssr: false,
  loading: () => <p className="p-8 text-ink-soft">Loading the calculator…</p>,
});

export default function Page() {
  return <Calculator />;
}
