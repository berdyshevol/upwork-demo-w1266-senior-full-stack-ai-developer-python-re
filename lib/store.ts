/**
 * Visitor state lives in the visitor's cookies, never in server memory (docs: .claude/adr/0001).
 * The demo runs on several serverless instances; a module-level store would lose writes.
 *
 * Two cookies so the imported rows cannot crowd out question edits and statuses:
 *   triage-imports — up to 5 imported briefs (body capped at 400 chars)
 *   triage-state   — question edits per brief + status per brief
 */
import 'server-only';
import { cookies } from 'next/headers';
import { SEEDED_BRIEFS } from './data';
import type { Brief, Status } from './types';

const IMPORTS_COOKIE = 'triage-imports';
const STATE_COOKIE = 'triage-state';
const MAX_COOKIE_BYTES = 3800;

export const MAX_IMPORTED = 5;
export const MAX_BODY = 400;
export const MAX_TITLE = 100;
export const MAX_QUESTIONS = 8;
export const MAX_QUESTION_LEN = 160;

export interface VisitorState {
  questionEdits: Record<string, string[]>;
  status: Record<string, Status>;
}

const EMPTY_STATE: VisitorState = { questionEdits: {}, status: {} };

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

function decode<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as T;
  } catch {
    return null; // tampered or truncated: fall back to seed
  }
}

const COOKIE_OPTS = { path: '/', httpOnly: true, sameSite: 'lax' as const, maxAge: 60 * 60 * 24 * 7 };

const STATUSES: Status[] = ['new', 'follow-up', 'pass'];

export async function readState(): Promise<VisitorState> {
  const parsed = decode<Partial<VisitorState>>((await cookies()).get(STATE_COOKIE)?.value);
  if (!parsed || typeof parsed !== 'object') return { ...EMPTY_STATE };
  const questionEdits: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(parsed.questionEdits ?? {})) {
    if (Array.isArray(v)) questionEdits[k] = v.filter((q) => typeof q === 'string');
  }
  const status: Record<string, Status> = {};
  for (const [k, v] of Object.entries(parsed.status ?? {})) {
    if (STATUSES.includes(v as Status)) status[k] = v as Status;
  }
  return { questionEdits, status };
}

/** ONLY from a server action or route handler. Drops the oldest question edits if over the cookie budget. */
export async function writeState(next: VisitorState): Promise<void> {
  const state: VisitorState = { questionEdits: { ...next.questionEdits }, status: { ...next.status } };
  let value = encode(state);
  while (value.length > MAX_COOKIE_BYTES && Object.keys(state.questionEdits).length) {
    delete state.questionEdits[Object.keys(state.questionEdits)[0]];
    value = encode(state);
  }
  (await cookies()).set(STATE_COOKIE, value, COOKIE_OPTS);
}

export async function readImports(): Promise<Brief[]> {
  const parsed = decode<Brief[]>((await cookies()).get(IMPORTS_COOKIE)?.value);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((b) => b && typeof b.id === 'string' && typeof b.title === 'string' && typeof b.body === 'string')
    .map((b) => ({ id: b.id, title: b.title, body: b.body, imported: true }));
}

/** ONLY from a server action or route handler. Keeps the newest MAX_IMPORTED rows. */
export async function writeImports(rows: Brief[]): Promise<void> {
  let kept = rows.slice(-MAX_IMPORTED).map(({ id, title, body }) => ({ id, title, body }));
  let value = encode(kept);
  while (value.length > MAX_COOKIE_BYTES && kept.length > 1) {
    kept = kept.slice(1);
    value = encode(kept);
  }
  (await cookies()).set(IMPORTS_COOKIE, value, COOKIE_OPTS);
}

export async function clearAll(): Promise<void> {
  const jar = await cookies();
  jar.delete(IMPORTS_COOKIE);
  jar.delete(STATE_COOKIE);
}

/** Seeded briefs with this visitor's imported rows merged over them by id. */
export async function listBriefs(): Promise<Brief[]> {
  const imported = await readImports();
  const byId = new Map<string, Brief>(SEEDED_BRIEFS.map((b) => [b.id, b]));
  for (const b of imported) byId.set(b.id, b);
  return [...byId.values()];
}

export async function findBrief(id: string): Promise<Brief | undefined> {
  return (await listBriefs()).find((b) => b.id === id);
}
