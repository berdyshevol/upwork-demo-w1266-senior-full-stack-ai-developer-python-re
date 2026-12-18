import { NextResponse } from 'next/server';
import { findBrief } from '@/lib/store';

export const dynamic = 'force-dynamic';

/** Read-only: the API-import shape of a brief. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const brief = await findBrief(id);
  if (!brief) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ id: brief.id, title: brief.title, body: brief.body });
}
