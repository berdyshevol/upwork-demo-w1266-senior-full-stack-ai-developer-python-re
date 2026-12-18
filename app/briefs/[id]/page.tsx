import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BriefWorkspace } from '@/components/BriefWorkspace';
import { findBrief, readState } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function BriefPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [brief, state] = await Promise.all([findBrief(id), readState()]);
  if (!brief) notFound();

  return (
    <div>
      <Link href="/" className="text-sm text-slate-500 hover:text-slate-800">
        ← Inbox
      </Link>
      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <article className="h-fit rounded-lg border border-slate-200 bg-white p-6 lg:sticky lg:top-6">
          <p className="font-mono text-xs text-slate-500">
            {brief.id}
            {brief.imported && ' · imported'}
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">{brief.title}</h1>
          <p data-testid="brief-body" className="mt-4 whitespace-pre-line leading-relaxed text-slate-700">
            {brief.body}
          </p>
        </article>
        <BriefWorkspace
          // Remount when the brief text changes (e.g. re-imported) so a stale analysis is not shown.
          key={`${brief.id}:${brief.body.length}`}
          brief={brief}
          initialStatus={state.status[brief.id] ?? 'new'}
          savedQuestions={state.questionEdits[brief.id] ?? null}
        />
      </div>
    </div>
  );
}
