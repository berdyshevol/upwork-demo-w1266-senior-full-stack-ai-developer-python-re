import type { Metadata } from 'next';
import Link from 'next/link';
import { AiModeBadge } from '@/components/AiModeBadge';
import './globals.css';

export const metadata: Metadata = {
  title: 'Inquiry Triage — brief-to-evidence reviewer',
  description: 'Review an anonymized project brief against past-project evidence before quoting.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
            <Link href="/" className="font-semibold tracking-tight text-slate-900">
              Inquiry Triage
            </Link>
            <nav className="flex gap-4 text-sm text-slate-600">
              <Link href="/" className="hover:text-slate-900">
                Inbox
              </Link>
              <Link href="/settings" className="hover:text-slate-900">
                Settings
              </Link>
            </nav>
            <div className="ml-auto">
              <AiModeBadge />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-6 pb-8 text-xs text-slate-500">
          Demo slice of milestone 1. Your imports, question edits and statuses are kept in this browser&apos;s cookies
          for 7 days; nothing you do here is shared with other visitors.
        </footer>
      </body>
    </html>
  );
}
