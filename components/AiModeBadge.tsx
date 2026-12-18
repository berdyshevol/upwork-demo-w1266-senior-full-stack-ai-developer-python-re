'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { providerLabel, readByok } from '@/lib/llm';

/** Shows which AI path the analysis will take: the visitor's own key, or the slow shared fallback. */
export function AiModeBadge() {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    const update = () => {
      const cfg = readByok();
      setLabel(cfg ? `AI: your ${providerLabel(cfg.provider)} key · ${cfg.model}` : 'AI: no key set');
    };
    update();
    window.addEventListener('byok-changed', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('byok-changed', update);
      window.removeEventListener('storage', update);
    };
  }, []);
  if (!label) return null;
  return (
    <Link href="/settings" className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50">
      {label}
    </Link>
  );
}
