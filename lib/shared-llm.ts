/**
 * The author's shared fallback endpoint (no key needed, slow, queued).
 * Server-only: DEMO_LLM_URL is never exposed to the browser. The demo itself carries
 * no credential — the endpoint adds its own.
 */
import 'server-only';
import { OUTPUT_SPEC, getEngagement, searchLibrary } from './library';
import type { Brief, ToolCallTrace } from './types';

export function sharedBaseUrl(): string | null {
  const url = process.env.DEMO_LLM_URL?.trim();
  return url ? url.replace(/\/+$/, '') : null;
}

/**
 * The shared endpoint is prompt-in / text-out with no tool calling, so the two agent tools
 * run here first and their results go into the prompt: search_library over the brief, then
 * get_engagement for each candidate.
 */
export function buildSharedPrompt(brief: Brief): { prompt: string; trace: ToolCallTrace[] } {
  const hits = searchLibrary(`${brief.title} ${brief.body}`, 4);
  const trace: ToolCallTrace[] = [
    {
      tool: 'search_library',
      input: 'brief keywords',
      output: hits.length ? hits.map((h) => `${h.projectId} (score ${h.score})`).join(', ') : 'no results',
    },
    ...hits.map((h) => ({ tool: 'get_engagement' as const, input: h.projectId, output: h.title })),
  ];
  const records = hits
    .map((h) => getEngagement(h.projectId))
    .filter((r): r is Exclude<ReturnType<typeof getEngagement>, { error: string }> => 'id' in r)
    .map((p) => `- ${p.id} "${p.title}": ${p.summary} Outcomes: ${p.outcomes.slice(0, 2).join('; ')}.`)
    .join('\n');
  const prompt = [
    'You are a pre-sales reviewer at a software agency triaging a client project brief.',
    `BRIEF ${brief.id}: ${brief.title}\n${brief.body.slice(0, 900)}`,
    `Tool results already gathered — search_library(brief keywords) then get_engagement(id) for each hit:\n${records || '(search_library returned no results)'}`,
    'Only cite project ids listed above.',
    OUTPUT_SPEC,
  ].join('\n\n');
  return { prompt, trace };
}

export type CreateJobResult = { ok: true; id: string } | { ok: false; status: number; message: string };

export async function createJob(base: string, prompt: string): Promise<CreateJobResult> {
  let res: Response;
  try {
    res = await fetch(base, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, profile: 'simple' }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { ok: false, status: 502, message: 'The shared AI endpoint could not be reached.' };
  }
  if (res.status === 429) {
    return { ok: false, status: 429, message: 'The shared AI key is busy (rate limited). Retry in a minute, or add your own key in Settings.' };
  }
  if (!res.ok) return { ok: false, status: 502, message: `The shared AI endpoint answered ${res.status}.` };
  const body = (await res.json().catch(() => null)) as { id?: unknown } | null;
  if (body?.id === undefined || body.id === null) {
    return { ok: false, status: 502, message: 'The shared AI endpoint returned no job id.' };
  }
  return { ok: true, id: String(body.id) };
}

export type JobState =
  | { status: 'running' }
  | { status: 'done'; response: string }
  | { status: 'error'; error: string };

export async function pollJob(base: string, id: string): Promise<JobState> {
  try {
    const res = await fetch(`${base}/${encodeURIComponent(id)}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (res.status === 429) return { status: 'running' }; // polling too fast; keep waiting
    const job = (await res.json()) as { status?: string; response?: unknown; error?: unknown };
    if (job.status === 'running' || job.status === 'queued' || job.status === 'pending') return { status: 'running' };
    if (job.status === 'done') return { status: 'done', response: String(job.response ?? '') };
    return { status: 'error', error: typeof job.error === 'string' ? job.error : 'The shared AI job failed.' };
  } catch {
    return { status: 'error', error: 'Lost contact with the shared AI endpoint.' };
  }
}
