import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-slate-600">That brief or library record does not exist (imported briefs live only in the browser that imported them).</p>
      <Link href="/" className="mt-4 inline-block text-sm underline">
        Back to the inbox
      </Link>
    </div>
  );
}
