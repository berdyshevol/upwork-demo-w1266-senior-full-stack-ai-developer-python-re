'use client';

import { useActionState } from 'react';
import { importCsv, type ImportResult } from '@/app/actions';

const EXAMPLE = `id,title,body
BR-1042,CRM contact sync (revised),"Keep HubSpot contacts and deals in sync with our Postgres app, both directions."
BR-2001,Clinic appointment reminders,"Patients book online; we need SMS reminders 24h before and a waitlist when slots free up."`;

export function ImportPanel() {
  const [state, action, pending] = useActionState<ImportResult, FormData>(importCsv, {});
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Import CSV</h2>
      <p className="mt-1 text-sm text-slate-600">
        Columns <code className="rounded bg-slate-100 px-1">id,title,body</code>. Rows are upserted by{' '}
        <code className="rounded bg-slate-100 px-1">id</code>: a repeated id updates that brief instead of adding a duplicate.
      </p>
      <form action={action} className="mt-3 space-y-3">
        <label htmlFor="csv" className="block text-sm font-medium text-slate-700">
          CSV text
        </label>
        <textarea
          id="csv"
          name="csv"
          rows={6}
          required
          placeholder={EXAMPLE}
          className="w-full rounded-md border border-slate-300 p-2 font-mono text-xs focus:border-slate-500 focus:outline-none"
        />
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {pending ? 'Importing…' : 'Import'}
          </button>
          {state.summary && (
            <span data-testid="import-summary" role="status" className="text-sm font-medium text-emerald-700">
              {state.summary}
            </span>
          )}
          {state.error && <span className="text-sm text-red-700">{state.error}</span>}
        </div>
        {state.notes && state.notes.length > 0 && (
          <ul className="list-disc pl-5 text-xs text-slate-500">
            {state.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500">Demo limit: your 5 most recent imported rows, body up to 400 characters.</p>
      </form>
    </section>
  );
}
