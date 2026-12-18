import { NextResponse } from 'next/server';
import { deterministicTrace, fallbackAnalysis } from '@/lib/library';
import { buildSharedPrompt, createJob, sharedBaseUrl } from '@/lib/shared-llm';
import { findBrief } from '@/lib/store';

export const dynamic = 'force-dynamic';

/**
 * Keyless analysis. Returns one of:
 *  - {error:"timeout"} (504)              when the visitor simulates an AI timeout
 *  - {requirements, matches, questions}  seeded fallback when the shared endpoint is not configured
 *  - {job}                                a queued job on the shared endpoint; poll /api/analyze/jobs/[job]
 */
export async function POST(req: Request) {
  const input = (await req.json().catch(() => ({}))) as { briefId?: unknown; simulateTimeout?: unknown };
  if (input.simulateTimeout === true) {
    await new Promise((r) => setTimeout(r, 1200));
    return NextResponse.json({ error: 'timeout' }, { status: 504 });
  }
  const brief = typeof input.briefId === 'string' ? await findBrief(input.briefId) : undefined;
  if (!brief) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const base = sharedBaseUrl();
  if (!base) {
    const analysis = fallbackAnalysis(brief);
    return NextResponse.json({ ...analysis, source: 'seeded', trace: deterministicTrace(brief, analysis) });
  }

  const { prompt, trace } = buildSharedPrompt(brief);
  const job = await createJob(base, prompt);
  if (!job.ok) {
    return NextResponse.json(
      { error: job.status === 429 ? 'rate_limited' : 'shared_unavailable', message: job.message },
      { status: job.status },
    );
  }
  return NextResponse.json({ job: job.id, source: 'shared', trace }, { status: 202 });
}
