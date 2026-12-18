import Link from 'next/link';
import { ImportPanel } from '@/components/ImportPanel';
import { StatusBadge } from '@/components/StatusBadge';
import { listBriefs, readState } from '@/lib/store';
import { resetDemo } from './actions';

export const dynamic = 'force-dynamic';

export default async function InboxPage() {
  const [briefs, state] = await Promise.all([listBriefs(), readState()]);
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
        <p className="mt-1 text-sm text-slate-600">
          Anonymized project briefs waiting for review. Open one to see extracted requirements, matched past projects and
          the questions to ask before quoting.
        </p>
        <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">ID</th>
                <th className="px-4 py-2.5 font-medium">Title</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {briefs.map((b) => (
                <tr key={b.id} data-testid="inbox-row" className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{b.id}</td>
                  <td className="px-4 py-3">
                    <Link href={`/briefs/${b.id}`} className="font-medium text-slate-900 hover:underline">
                      {b.title}
                    </Link>
                    {b.imported && <span className="ml-2 text-xs text-slate-400">imported</span>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={state.status[b.id] ?? 'new'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form action={resetDemo} className="mt-3">
          <button type="submit" className="text-xs text-slate-500 underline hover:text-slate-800">
            Reset my demo data
          </button>
        </form>
      </section>
      <aside className="space-y-4">
        <ImportPanel />
        <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">
          <h2 className="font-semibold text-slate-900">API import shape</h2>
          <p className="mt-1">
            Each brief is also readable as JSON, e.g.{' '}
            <a className="font-mono text-xs text-sky-700 underline" href="/api/briefs/BR-1041">
              GET /api/briefs/BR-1041
            </a>
            .
          </p>
        </section>
      </aside>
    </div>
  );
}
