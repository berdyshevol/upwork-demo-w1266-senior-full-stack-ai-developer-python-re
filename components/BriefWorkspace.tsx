'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { resetQuestions, saveQuestions, setStatus } from '@/app/actions';
import { AnalysisTimeout, runByokAgent } from '@/lib/agent';
import { getProject } from '@/lib/data';
import { fallbackAnalysis } from '@/lib/library';
import { providerLabel, readByok } from '@/lib/llm';
import { STATUS_LABEL, type Analysis, type AnalysisSource, type Brief, type Status, type ToolCallTrace } from '@/lib/types';

type Phase = 'loading' | 'waiting-shared' | 'done' | 'error';

const BYOK_HINT = 'Choose a provider and paste your API key in Settings to enable live AI.';
const SHARED_WAIT_MS = 180_000;
const BYOK_TIMEOUT_MS = 90_000;

interface Props {
  brief: Brief;
  initialStatus: Status;
  savedQuestions: string[] | null;
}

export function BriefWorkspace({ brief, initialStatus, savedQuestions }: Props) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [source, setSource] = useState<{ kind: AnalysisSource; label: string } | null>(null);
  const [trace, setTrace] = useState<ToolCallTrace[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [simulateTimeout, setSimulateTimeout] = useState(false);

  const [questions, setQuestions] = useState<string[]>(savedQuestions ?? []);
  const [hasSavedEdits, setHasSavedEdits] = useState(savedQuestions !== null);
  const [dirty, setDirty] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [status, setLocalStatus] = useState<Status>(initialStatus);
  const [pending, startTransition] = useTransition();

  // Refs so the async run sees current values without re-creating the callback.
  const keepQuestions = useRef(savedQuestions !== null);
  keepQuestions.current = hasSavedEdits || dirty;
  const runId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  // The parent remounts this component when the brief changes; a server refresh after
  // saving must not re-run the analysis, so the callback reads the brief from a ref.
  const briefRef = useRef(brief);

  const finish = useCallback((id: number, result: Analysis, src: { kind: AnalysisSource; label: string }, t: ToolCallTrace[]) => {
    if (runId.current !== id) return;
    setAnalysis(result);
    setSource(src);
    setTrace(t);
    setError(null);
    setPhase('done');
    // The analysis never overwrites the reviewer's own question list.
    if (!keepQuestions.current) setQuestions(result.questions);
  }, []);

  const fail = useCallback((id: number, message: string) => {
    if (runId.current !== id) return;
    setError(message);
    setPhase('error');
  }, []);

  const run = useCallback(
    async (simulate: boolean) => {
      const brief = briefRef.current;
      const id = ++runId.current;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setPhase('loading');
      setError(null);
      setWarning(null);
      setElapsed(0);

      if (simulate) {
        // Ask the server to behave like an AI call that never came back.
        await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ briefId: brief.id, simulateTimeout: true }),
          signal: ctrl.signal,
        }).catch(() => null);
        fail(id, 'The analysis timed out: the AI did not answer in time. Your questions and status are unchanged.');
        return;
      }

      const cfg = readByok();
      if (cfg) {
        const timer = setTimeout(() => ctrl.abort(new AnalysisTimeout()), BYOK_TIMEOUT_MS);
        try {
          const { analysis: a, trace: t } = await runByokAgent(brief, cfg, ctrl.signal);
          const label =
            cfg.provider === 'mock' ? 'mock model (test key)' : `Live: your ${providerLabel(cfg.provider)} key · ${cfg.model}`;
          finish(id, a, { kind: cfg.provider === 'mock' ? 'mock' : 'byok', label }, t);
        } catch (e) {
          if (runId.current !== id) return;
          if (ctrl.signal.aborted) {
            fail(id, 'The analysis timed out: the AI did not answer in time. Your questions and status are unchanged.');
          } else {
            const a = fallbackAnalysis(brief);
            finish(id, a, { kind: 'seeded', label: 'Seeded result (live call failed)' }, []);
            setWarning(`Live AI call failed: ${e instanceof Error ? e.message : String(e)}. Showing the seeded result.`);
          }
        } finally {
          clearTimeout(timer);
        }
        return;
      }

      // No key: the server decides between the shared fallback and the seeded result.
      let res: Response;
      try {
        res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ briefId: brief.id }),
          signal: ctrl.signal,
        });
      } catch {
        fail(id, 'Could not reach the analysis service. Check your connection and retry.');
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (res.status === 504) return fail(id, 'The analysis timed out. Your questions and status are unchanged.');
      if (res.status === 200) {
        finish(id, body as Analysis, { kind: 'seeded', label: 'Seeded result (no key)' }, body.trace ?? []);
        return;
      }
      if (res.status !== 202 || !body.job) {
        const a = fallbackAnalysis(brief);
        finish(id, a, { kind: 'seeded', label: 'Seeded result (shared AI unavailable)' }, []);
        setWarning(body.message ?? 'The shared AI key is unavailable right now. Showing the seeded result.');
        return;
      }

      // Shared, queued, slow: poll our own route until done or ~3 minutes pass.
      setPhase('waiting-shared');
      setTrace(body.trace ?? []);
      const started = Date.now();
      while (runId.current === id) {
        await new Promise((r) => setTimeout(r, 2000));
        if (runId.current !== id) return;
        const waited = Date.now() - started;
        setElapsed(Math.round(waited / 1000));
        if (waited > SHARED_WAIT_MS) {
          fail(id, 'The analysis timed out after 3 minutes on the shared key. Retry, or add your own key in Settings for instant replies.');
          return;
        }
        const poll = await fetch(`/api/analyze/jobs/${encodeURIComponent(body.job)}`, { signal: ctrl.signal })
          .then((r) => r.json())
          .catch(() => ({ status: 'running' }));
        if (poll.status === 'running') continue;
        if (poll.status === 'done') {
          finish(id, poll.analysis, { kind: 'shared', label: "Live: author's shared key" }, body.trace ?? []);
        } else {
          fail(id, `The shared AI job failed: ${poll.error ?? 'unknown error'}.`);
        }
        return;
      }
    },
    [fail, finish],
  );

  useEffect(() => {
    run(false);
    return () => {
      runId.current++;
      abortRef.current?.abort();
    };
  }, [run]);

  const editQuestion = (i: number, value: string) => {
    setQuestions((qs) => qs.map((q, j) => (j === i ? value : q)));
    setDirty(true);
    setJustSaved(false);
  };
  const addQuestion = () => {
    setQuestions((qs) => [...qs, '']);
    setDirty(true);
    setJustSaved(false);
  };
  const deleteQuestion = (i: number) => {
    setQuestions((qs) => qs.filter((_, j) => j !== i));
    setDirty(true);
    setJustSaved(false);
  };
  const save = () =>
    startTransition(async () => {
      const clean = await saveQuestions(brief.id, questions);
      setQuestions(clean);
      setHasSavedEdits(true);
      setDirty(false);
      setJustSaved(true);
    });
  const resetToAi = () =>
    startTransition(async () => {
      await resetQuestions(brief.id);
      setHasSavedEdits(false);
      setDirty(false);
      setJustSaved(false);
      setQuestions(analysis?.questions ?? []);
    });
  const changeStatus = (s: Status) =>
    startTransition(async () => {
      await setStatus(brief.id, s);
      setLocalStatus(s);
    });

  const busy = phase === 'loading' || phase === 'waiting-shared';

  return (
    <div className="space-y-5">
      {/* Decision bar */}
      <section className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <span className="text-sm text-slate-600">Decision:</span>
        <span data-testid="brief-status" className="rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-medium">
          {STATUS_LABEL[status]}
        </span>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => changeStatus('follow-up')}
            disabled={pending}
            aria-pressed={status === 'follow-up'}
            className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            Follow-up
          </button>
          <button
            type="button"
            onClick={() => changeStatus('pass')}
            disabled={pending}
            aria-pressed={status === 'pass'}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            Pass
          </button>
          {status !== 'new' && (
            <button type="button" onClick={() => changeStatus('new')} disabled={pending} className="px-2 text-xs text-slate-500 underline">
              Undo
            </button>
          )}
        </div>
      </section>

      {/* Analysis controls */}
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div data-testid="analysis-status" data-state={phase} className="text-sm" aria-live="polite">
            {phase === 'loading' && <span className="text-slate-600">Running the triage agent…</span>}
            {phase === 'waiting-shared' && (
              <span className="text-amber-700">
                Answering on the author&apos;s shared key, this takes a while ({elapsed}s). Add your own key in{' '}
                <Link href="/settings" className="underline">
                  Settings
                </Link>{' '}
                for instant replies.
              </span>
            )}
            {phase === 'done' && source && (
              <span className="text-slate-600">
                Source: <span data-testid="analysis-source" className="font-medium text-slate-800">{source.label}</span>
              </span>
            )}
            {phase === 'error' && <span className="text-red-700">Analysis failed</span>}
          </div>
          <label className="ml-auto flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={simulateTimeout}
              onChange={(e) => setSimulateTimeout(e.target.checked)}
              className="h-4 w-4"
            />
            Simulate AI timeout
          </label>
          <button
            type="button"
            onClick={() => run(simulateTimeout)}
            disabled={busy}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-50"
          >
            Re-run analysis
          </button>
        </div>
        {phase === 'error' && error && (
          <div role="alert" className="mt-3 flex items-center gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => run(simulateTimeout)}
              className="ml-auto rounded-md bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-600"
            >
              Retry
            </button>
          </div>
        )}
        {warning && <p className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-800">{warning}</p>}
        {phase === 'done' && source?.kind === 'seeded' && (
          <p className="mt-3 rounded-md bg-sky-50 p-3 text-sm text-sky-800">
            {BYOK_HINT}{' '}
            <Link href="/settings" className="font-medium underline">
              Open Settings
            </Link>
          </p>
        )}
      </section>

      {/* Requirements */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Extracted requirements</h2>
        {analysis ? (
          <ul data-testid="requirements" className={`mt-2 list-disc space-y-1 pl-5 text-sm ${busy ? 'opacity-50' : ''}`}>
            {analysis.requirements.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        ) : (
          <Skeleton />
        )}
      </section>

      {/* Evidence */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Matched past projects</h2>
        {!analysis ? (
          <Skeleton />
        ) : analysis.matches.length === 0 ? (
          <p className="mt-2 rounded-md bg-slate-50 p-3 text-sm text-slate-700">
            <strong>No relevant past project found</strong>. Nothing in the library covers this work closely enough to cite
            as evidence, so no weak matches are shown.
          </p>
        ) : (
          <ol className={`mt-3 space-y-3 ${busy ? 'opacity-50' : ''}`}>
            {analysis.matches.map((m) => {
              const p = getProject(m.projectId);
              if (!p) return null;
              return (
                <li key={m.projectId} data-testid="match" className="rounded-md border border-slate-200 p-3">
                  <div className="flex items-baseline gap-2">
                    <Link href={`/library/${p.id}`} className="font-medium text-sky-700 hover:underline">
                      {p.title}
                    </Link>
                    <span className="font-mono text-xs text-slate-400">{p.id}</span>
                  </div>
                  <p data-testid="match-why" className="mt-1 text-sm text-slate-700">
                    {m.why}
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Open questions */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <h2 className="font-semibold">Open questions before quoting</h2>
          <span className="text-xs text-slate-500">
            {hasSavedEdits ? 'Your edited list (kept across re-runs)' : 'Suggested by the analysis'}
          </span>
        </div>
        {questions.length === 0 && !analysis && !hasSavedEdits ? (
          <Skeleton />
        ) : (
          <ul className="mt-3 space-y-2">
            {questions.map((q, i) => (
              <li key={i} className="flex gap-2">
                <input
                  data-testid="question-input"
                  aria-label={`Question ${i + 1}`}
                  value={q}
                  onChange={(e) => editQuestion(i, e.target.value)}
                  className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={`Delete question ${i + 1}`}
                  onClick={() => deleteQuestion(i)}
                  className="rounded-md px-2 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                >
                  ✕
                </button>
              </li>
            ))}
            {questions.length === 0 && <li className="text-sm text-slate-500">No open questions.</li>}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={addQuestion} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
            Add question
          </button>
          <button
            type="button"
            onClick={save}
            disabled={pending || !dirty}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-40"
          >
            Save questions
          </button>
          {dirty && <span className="text-xs text-amber-700">Unsaved changes</span>}
          {justSaved && !dirty && (
            <span data-testid="questions-saved" className="text-xs text-emerald-700">
              Saved
            </span>
          )}
          {hasSavedEdits && (
            <button type="button" onClick={resetToAi} disabled={pending} className="ml-auto text-xs text-slate-500 underline">
              Reset to suggested questions
            </button>
          )}
        </div>
      </section>

      {/* Agent trace */}
      {trace.length > 0 && (
        <section data-testid="tool-trace" className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold">Agent tool calls</h2>
          <ol className="mt-2 space-y-1 font-mono text-xs text-slate-600">
            {trace.map((t, i) => (
              <li key={i}>
                <span className="text-slate-900">{t.tool}</span>({JSON.stringify(t.input)}) → {t.output}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="mt-3 space-y-2" aria-hidden>
      <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200" />
      <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200" />
    </div>
  );
}
