'use client';

import { useEffect, useState } from 'react';
import { PROVIDERS, clearByok, defaultModel, readByok, writeByok, type ProviderId } from '@/lib/llm';

export default function SettingsPage() {
  const [provider, setProvider] = useState<ProviderId>('anthropic');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState(defaultModel('anthropic'));
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const cfg = readByok();
    if (cfg && cfg.provider !== 'mock') {
      setProvider(cfg.provider);
      setApiKey(cfg.apiKey);
      setModel(cfg.model);
    }
  }, []);

  const current = PROVIDERS.find((p) => p.id === provider)!;

  const notify = () => window.dispatchEvent(new Event('byok-changed'));

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-semibold tracking-tight">AI settings</h1>
      <p className="mt-2 text-sm text-slate-600">
        Bring your own key for instant analyses. The key is stored only in this browser (localStorage) and is sent
        directly from your browser to the provider — never to this app&apos;s server. Without a key, analyses run on the
        author&apos;s shared key, which is queued and can take minutes.
      </p>
      <form
        className="mt-6 space-y-4 rounded-lg border border-slate-200 bg-white p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!apiKey.trim()) {
            setMessage('Paste an API key first.');
            return;
          }
          writeByok({ provider, apiKey: apiKey.trim(), model });
          notify();
          setMessage('Saved in this browser only.');
        }}
      >
        <div>
          <label htmlFor="provider" className="block text-sm font-medium text-slate-700">
            Provider
          </label>
          <select
            id="provider"
            value={provider}
            onChange={(e) => {
              const p = e.target.value as ProviderId;
              setProvider(p);
              setModel(defaultModel(p));
              setMessage(null);
            }}
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm"
          >
            {PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="apiKey" className="block text-sm font-medium text-slate-700">
            {current.label} API key
          </label>
          <input
            id="apiKey"
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 font-mono text-sm"
          />
        </div>
        <div>
          <label htmlFor="model" className="block text-sm font-medium text-slate-700">
            Model
          </label>
          <select
            id="model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm"
          >
            {current.models.map((m, i) => (
              <option key={m} value={m}>
                {m}
                {i === 0 ? ' (default)' : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              clearByok();
              setApiKey('');
              notify();
              setMessage('Key removed from this browser.');
            }}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
          >
            Clear
          </button>
          {message && (
            <span role="status" className="text-sm text-slate-600">
              {message}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
