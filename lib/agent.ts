/**
 * The triage agent: an LLM with exactly two tools over the seeded library,
 * search_library(query) and get_engagement(id). Runs in the browser with the
 * visitor's own key (BYOK).
 */
import { generateText, stepCountIs, tool } from 'ai';
import { z } from 'zod';
import { getModel, type ByokConfig } from './llm';
import {
  OUTPUT_SPEC,
  deterministicTrace,
  extractJson,
  fallbackAnalysis,
  getEngagement,
  sanitizeAnalysis,
  searchLibrary,
} from './library';
import type { Analysis, Brief, ToolCallTrace } from './types';

export class AnalysisTimeout extends Error {
  constructor() {
    super('timeout');
  }
}

const SYSTEM =
  'You are a pre-sales reviewer at a software agency. Given a client project brief, extract its requirements, ' +
  'find past projects that prove the agency has done this kind of work, and list what must be asked before quoting. ' +
  'Use search_library to find candidate past projects (try a few focused queries) and get_engagement to read a candidate before citing it. ' +
  'Only cite projects you have read with get_engagement. ' +
  OUTPUT_SPEC;

export async function runByokAgent(
  brief: Brief,
  cfg: ByokConfig,
  signal: AbortSignal,
): Promise<{ analysis: Analysis; trace: ToolCallTrace[] }> {
  if (cfg.provider === 'mock') {
    // Deterministic stand-in for tests: same tools, canned reasoning.
    const analysis = fallbackAnalysis(brief);
    await new Promise((r) => setTimeout(r, 150));
    return { analysis, trace: deterministicTrace(brief, analysis) };
  }

  const trace: ToolCallTrace[] = [];
  const result = await generateText({
    model: getModel(cfg),
    system: SYSTEM,
    prompt: `Brief ${brief.id}: ${brief.title}\n\n${brief.body}`,
    tools: {
      search_library: tool({
        description: 'Keyword search over the past-project library. Returns project ids, titles and scores.',
        inputSchema: z.object({ query: z.string().describe('Keywords, e.g. "subscription billing proration"') }),
        execute: async ({ query }) => {
          const hits = searchLibrary(query);
          trace.push({
            tool: 'search_library',
            input: query,
            output: hits.length ? hits.map((h) => `${h.projectId} (score ${h.score})`).join(', ') : 'no results',
          });
          return hits;
        },
      }),
      get_engagement: tool({
        description: 'Full record of one past engagement by id: summary, tags, outcomes, stack.',
        inputSchema: z.object({ id: z.string().describe('Project id such as P-201') }),
        execute: async ({ id }) => {
          const rec = getEngagement(id);
          trace.push({ tool: 'get_engagement', input: id, output: 'title' in rec ? rec.title : rec.error });
          return rec;
        },
      }),
    },
    stopWhen: stepCountIs(8),
    abortSignal: signal,
  });

  const analysis = sanitizeAnalysis(extractJson(result.text));
  if (!analysis) throw new Error('The model replied, but not in the expected format. Retry, or try another model.');
  return { analysis, trace };
}
