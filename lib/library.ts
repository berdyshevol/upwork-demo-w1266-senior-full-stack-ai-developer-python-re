/**
 * The two agent tools and the deterministic analyzer. Pure functions over the seeded
 * library, safe on both server and browser.
 */
import { PROJECTS, SEEDED_ANALYSES, getProject } from './data';
import type { Analysis, Brief, Match, Project, ToolCallTrace } from './types';

const STOPWORDS = new Set(
  ('a an and are as at be both but by can each for from has have if in into is it its of on or our ' +
    'should so that the their them they this to we want with would need needs must will about all ' +
    'also any before been being more most other over same some such than then there these those ' +
    'through under until very what when where which while who why your you one two per currently ' +
    'today work works close data rather').split(' '),
);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

export interface SearchHit {
  projectId: string;
  title: string;
  score: number;
  matched: string[];
}

/** Minimum score for a project to count as relevant: roughly three tag hits. */
export const RELEVANCE_THRESHOLD = 8;

/** Tool 1 — keyword/tag scoring over the library (the production version would be vector search). */
export function searchLibrary(query: string, limit = 5): SearchHit[] {
  const tokens = new Set(tokenize(query));
  const hits: SearchHit[] = [];
  for (const p of PROJECTS) {
    let score = 0;
    const matched = new Set<string>();
    const titleWords = new Set(tokenize(p.title));
    for (const t of tokens) {
      if (p.tags.includes(t)) {
        score += 3;
        matched.add(t);
      } else if (titleWords.has(t)) {
        score += 2;
        matched.add(t);
      }
    }
    if (score > 0) hits.push({ projectId: p.id, title: p.title, score, matched: [...matched] });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Tool 2 — the full engagement record. */
export function getEngagement(id: string): Project | { error: string } {
  return getProject(id) ?? { error: `No engagement with id ${id}` };
}

const PROVIDERS = /\b(stripe|paddle|braintree|adyen|chargebee|recurly|paypal|square|mollie)\b/i;

/** Heuristic analysis for briefs with no seeded result (e.g. a visitor's CSV import). */
export function heuristicAnalysis(brief: Brief): Analysis {
  const sentences = brief.body
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter((s) => s.length > 12);
  const wants = sentences.filter((s) => /\b(need|want|must|should|require|has to|have to)\b/i.test(s));
  const requirements = (wants.length ? wants : sentences).slice(0, 5);

  const hits = searchLibrary(`${brief.title} ${brief.body}`).filter((h) => h.score >= RELEVANCE_THRESHOLD);
  const matches: Match[] = hits.slice(0, 3).map((h) => ({
    projectId: h.projectId,
    why: `Covers ${h.matched.slice(0, 4).join(', ')}, which this brief also asks for.`,
  }));

  const text = `${brief.title} ${brief.body}`;
  const questions: string[] = [];
  if (/\b(payment|billing|subscription|invoice|checkout|card)s?\b/i.test(text) && !PROVIDERS.test(text)) {
    questions.push('Which payment provider?');
  }
  if (/\bcrm\b/i.test(text) && !/\b(hubspot|salesforce|pipedrive|zoho)\b/i.test(text)) {
    questions.push('Which CRM is the source of truth?');
  }
  if (/\b(sms|text message)\b/i.test(text) && !/\b(twilio|messagebird|vonage)\b/i.test(text)) {
    questions.push('Is there an existing SMS provider account, and which countries do messages go to?');
  }
  if (!/\b(deadline|launch|by (january|february|march|april|may|june|july|august|september|october|november|december)|weeks?|q[1-4])\b/i.test(text)) {
    questions.push('Is there a target launch date?');
  }
  if (!/\b(budget|\$|€|£)\b/i.test(text)) {
    questions.push('What budget range should the quote fit?');
  }
  return { requirements, matches, questions: questions.slice(0, 4) };
}

/** The fallback result for a brief: seeded when the brief is the unmodified seed, heuristic otherwise. */
export function fallbackAnalysis(brief: Brief): Analysis {
  if (!brief.imported && SEEDED_ANALYSES[brief.id]) return SEEDED_ANALYSES[brief.id];
  return heuristicAnalysis(brief);
}

/** Trace of the tool calls the deterministic path makes, so every mode shows its evidence. */
export function deterministicTrace(brief: Brief, analysis: Analysis): ToolCallTrace[] {
  const query = tokenize(brief.title).join(' ');
  const hits = searchLibrary(`${brief.title} ${brief.body}`);
  const trace: ToolCallTrace[] = [
    {
      tool: 'search_library',
      input: query,
      output: hits.length ? hits.map((h) => `${h.projectId} (score ${h.score})`).join(', ') : 'no results',
    },
  ];
  for (const m of analysis.matches) {
    trace.push({ tool: 'get_engagement', input: m.projectId, output: getProject(m.projectId)?.title ?? 'not found' });
  }
  if (!analysis.matches.length && hits[0]) {
    trace.push({
      tool: 'get_engagement',
      input: hits[0].projectId,
      output: `${hits[0].title} — below relevance threshold, not shown`,
    });
  }
  return trace;
}

/** Validate untrusted model output into an Analysis: known project ids only, max three matches. */
export function sanitizeAnalysis(raw: unknown): Analysis | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const strings = (v: unknown, max: number) =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((s) => s.trim().slice(0, 300)).slice(0, max)
      : [];
  const requirements = strings(r.requirements, 8);
  const questions = strings(r.questions, 8);
  const seen = new Set<string>();
  const matches: Match[] = [];
  if (Array.isArray(r.matches)) {
    for (const m of r.matches) {
      if (!m || typeof m !== 'object') continue;
      const { projectId, why } = m as Record<string, unknown>;
      if (typeof projectId !== 'string' || !getProject(projectId) || seen.has(projectId)) continue;
      seen.add(projectId);
      matches.push({ projectId, why: typeof why === 'string' ? why.slice(0, 300) : '' });
      if (matches.length === 3) break;
    }
  }
  if (!requirements.length) return null;
  return { requirements, matches, questions };
}

/** Pull the first JSON object out of a model's text reply. */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

export const OUTPUT_SPEC =
  'Reply with ONLY a JSON object: {"requirements": string[], "matches": [{"projectId": string, "why": string}], "questions": string[]}. ' +
  '"requirements": 3-6 short requirements extracted from the brief. ' +
  '"matches": at most 3 past projects that genuinely fit, each "why" one sentence naming the overlapping work; use [] if none fit — never include weak matches. ' +
  '"questions": 2-4 open questions about information the brief is missing that is needed before quoting (e.g. "Which payment provider?" when none is named).';
