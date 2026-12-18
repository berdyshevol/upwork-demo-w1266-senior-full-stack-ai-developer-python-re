/**
 * BYOK model factory. Runs in the BROWSER only: the visitor's key goes from their
 * localStorage straight to the provider and never touches this app's server.
 */
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';

export type ProviderId = 'anthropic' | 'openai' | 'google';

export const PROVIDERS: { id: ProviderId; label: string; models: string[] }[] = [
  { id: 'anthropic', label: 'Anthropic', models: ['claude-haiku-4-5', 'claude-sonnet-4-6', 'claude-opus-4-7'] },
  { id: 'openai', label: 'OpenAI', models: ['gpt-4o-mini', 'gpt-4o', 'o1-mini'] },
  { id: 'google', label: 'Google', models: ['gemini-2.0-flash', 'gemini-2.5-pro'] },
];

export interface ByokConfig {
  /** 'mock' is the test sentinel: deterministic output, no network. */
  provider: ProviderId | 'mock';
  apiKey: string;
  model: string;
}

export const BYOK_KEY = 'byok';

export function readByok(): ByokConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BYOK_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<ByokConfig>;
    if (!v || typeof v.apiKey !== 'string' || !v.apiKey || typeof v.provider !== 'string') return null;
    if (v.provider !== 'mock' && !PROVIDERS.some((p) => p.id === v.provider)) return null;
    return { provider: v.provider, apiKey: v.apiKey, model: v.model || defaultModel(v.provider) };
  } catch {
    return null;
  }
}

export function writeByok(cfg: ByokConfig) {
  window.localStorage.setItem(BYOK_KEY, JSON.stringify(cfg));
}

export function clearByok() {
  window.localStorage.removeItem(BYOK_KEY);
}

export function defaultModel(provider: string): string {
  return PROVIDERS.find((p) => p.id === provider)?.models[0] ?? 'mock';
}

export function providerLabel(provider: string): string {
  return PROVIDERS.find((p) => p.id === provider)?.label ?? provider;
}

/** The model instance for a real provider. The mock sentinel is handled by the caller. */
export function getModel(cfg: ByokConfig): LanguageModel {
  // Browser → provider directly; the flag marks that this is intentional.
  const opts = { apiKey: cfg.apiKey, dangerouslyAllowBrowser: true };
  switch (cfg.provider) {
    case 'anthropic':
      return createAnthropic({
        ...opts,
        headers: { 'anthropic-dangerous-direct-browser-access': 'true' },
      })(cfg.model);
    case 'openai':
      return createOpenAI(opts)(cfg.model);
    case 'google':
      return createGoogleGenerativeAI(opts)(cfg.model);
    default:
      throw new Error(`Unknown provider ${cfg.provider}`);
  }
}
