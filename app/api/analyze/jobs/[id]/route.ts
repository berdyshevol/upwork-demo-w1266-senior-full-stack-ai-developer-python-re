import { NextResponse } from 'next/server';
import { extractJson, sanitizeAnalysis } from '@/lib/library';
import { pollJob, sharedBaseUrl } from '@/lib/shared-llm';

export const dynamic = 'force-dynamic';

/** One poll of a shared-endpoint job. The browser calls this every ~2s and gives up after ~3 minutes. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return NextResponse.json({ status: 'error', error: 'Bad job id.' }, { status: 400 });
  const base = sharedBaseUrl();
  if (!base) return NextResponse.json({ status: 'error', error: 'The shared AI fallback is off.' }, { status: 503 });

  const job = await pollJob(base, id);
  if (job.status !== 'done') return NextResponse.json(job);
  const analysis = sanitizeAnalysis(extractJson(job.response));
  if (!analysis) return NextResponse.json({ status: 'error', error: 'The shared model replied in an unexpected format.' });
  return NextResponse.json({ status: 'done', analysis });
}
