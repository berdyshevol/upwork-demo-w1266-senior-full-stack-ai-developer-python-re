'use server';

import { revalidatePath } from 'next/cache';
import { parseCsv } from '@/lib/csv';
import {
  MAX_BODY,
  MAX_IMPORTED,
  MAX_QUESTIONS,
  MAX_QUESTION_LEN,
  MAX_TITLE,
  clearAll,
  listBriefs,
  readImports,
  readState,
  writeImports,
  writeState,
} from '@/lib/store';
import type { Brief, Status } from '@/lib/types';

export interface ImportResult {
  summary?: string;
  notes?: string[];
  error?: string;
}

const ID_RE = /^[A-Za-z0-9_-]{1,32}$/;

export async function importCsv(_prev: ImportResult, form: FormData): Promise<ImportResult> {
  const text = String(form.get('csv') ?? '').slice(0, 20_000);
  const rows = parseCsv(text);
  if (!rows.length) return { error: 'Paste CSV text with columns id,title,body.' };

  const header = rows[0].map((h) => h.trim().toLowerCase());
  let data = rows;
  let idx = { id: 0, title: 1, body: 2 };
  if (header.includes('id') && header.includes('title') && header.includes('body')) {
    idx = { id: header.indexOf('id'), title: header.indexOf('title'), body: header.indexOf('body') };
    data = rows.slice(1);
  }

  const notes: string[] = [];
  const parsed: Brief[] = [];
  data.forEach((r, i) => {
    const id = (r[idx.id] ?? '').trim();
    const title = (r[idx.title] ?? '').trim();
    const body = (r[idx.body] ?? '').trim();
    if (!ID_RE.test(id) || !title || !body) {
      notes.push(`Row ${i + 1} skipped: needs an id (letters, digits, - or _), a title and a body.`);
      return;
    }
    if (body.length > MAX_BODY) notes.push(`${id}: body trimmed to ${MAX_BODY} characters for the demo.`);
    parsed.push({ id, title: title.slice(0, MAX_TITLE), body: body.slice(0, MAX_BODY) });
  });
  if (!parsed.length) return { error: 'No valid rows found.', notes };

  // Within one paste, the last row for an id wins.
  const incoming = new Map<string, Brief>();
  for (const b of parsed) incoming.set(b.id, b);

  const existing = new Set((await listBriefs()).map((b) => b.id));
  let created = 0;
  let updated = 0;
  for (const id of incoming.keys()) (existing.has(id) ? updated++ : created++);

  const imports = (await readImports()).filter((b) => !incoming.has(b.id));
  const next = [...imports, ...incoming.values()];
  if (next.length > MAX_IMPORTED) {
    notes.push(`The demo keeps your ${MAX_IMPORTED} most recent imported rows; older ones were dropped.`);
  }
  await writeImports(next);
  revalidatePath('/');
  return { summary: `${created} created, ${updated} updated`, notes };
}

export async function setStatus(briefId: string, status: Status): Promise<void> {
  if (!['new', 'follow-up', 'pass'].includes(status)) return;
  const state = await readState();
  await writeState({ ...state, status: { ...state.status, [briefId]: status } });
  revalidatePath('/');
  revalidatePath(`/briefs/${briefId}`);
}

export async function saveQuestions(briefId: string, questions: string[]): Promise<string[]> {
  const clean = questions
    .map((q) => String(q).trim().slice(0, MAX_QUESTION_LEN))
    .filter(Boolean)
    .slice(0, MAX_QUESTIONS);
  const state = await readState();
  const questionEdits = { ...state.questionEdits };
  delete questionEdits[briefId]; // re-insert so this brief counts as most recent
  questionEdits[briefId] = clean;
  await writeState({ ...state, questionEdits });
  revalidatePath(`/briefs/${briefId}`);
  return clean;
}

export async function resetQuestions(briefId: string): Promise<void> {
  const state = await readState();
  const questionEdits = { ...state.questionEdits };
  delete questionEdits[briefId];
  await writeState({ ...state, questionEdits });
  revalidatePath(`/briefs/${briefId}`);
}

export async function resetDemo(): Promise<void> {
  await clearAll();
  revalidatePath('/');
}
