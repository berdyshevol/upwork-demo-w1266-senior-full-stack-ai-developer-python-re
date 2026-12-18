import { STATUS_LABEL, type Status } from '@/lib/types';

const STYLE: Record<Status, string> = {
  new: 'bg-sky-50 text-sky-700 ring-sky-200',
  'follow-up': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  pass: 'bg-slate-100 text-slate-600 ring-slate-300',
};

export function StatusBadge({ status, testId = 'status-badge' }: { status: Status; testId?: string }) {
  return (
    <span data-testid={testId} className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
