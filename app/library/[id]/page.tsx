import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PROJECTS, getProject } from '@/lib/data';

export function generateStaticParams() {
  return PROJECTS.map((p) => ({ id: p.id }));
}

export default async function LibraryRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = getProject(id);
  if (!p) notFound();
  return (
    <article className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white p-8">
      <p className="font-mono text-xs text-slate-500">Source record · {p.id}</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">{p.title}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {p.client} · {p.year}
      </p>
      <p className="mt-5 leading-relaxed text-slate-700">{p.summary}</p>

      <h2 className="mt-6 font-semibold">Outcomes</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
        {p.outcomes.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ul>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="text-sm font-semibold">Stack</h2>
          <p className="mt-1 text-sm text-slate-700">{p.stack.join(', ')}</p>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Tags</h2>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {p.tags.map((t) => (
              <span key={t} className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>
      <Link href="/" className="mt-8 inline-block text-sm text-slate-500 hover:text-slate-800">
        ← Inbox
      </Link>
    </article>
  );
}
