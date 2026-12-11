import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileEdit,
  Lock,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type {
  AttendanceStatus,
  BillStatus,
  ExpenseStatus,
  WagePayoutStatus,
} from '../types';

type AnyStatus =
  | ExpenseStatus
  | AttendanceStatus
  | BillStatus
  | WagePayoutStatus
  | 'Discrepancy'
  | 'Reconciled';

export function StatusBadge({ status }: { status: AnyStatus }) {
  const config: Record<
    AnyStatus,
    { bg: string; text: string; border: string; icon: typeof CheckCircle2 }
  > = {
    Draft: {
      bg: 'bg-slate-100',
      text: 'text-slate-700',
      border: 'border-slate-200',
      icon: FileEdit,
    },
    Submitted: {
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200',
      icon: Clock,
    },
    Returned: {
      bg: 'bg-orange-50',
      text: 'text-orange-800',
      border: 'border-orange-200',
      icon: RotateCcw,
    },
    Rejected: {
      bg: 'bg-red-50',
      text: 'text-red-800',
      border: 'border-red-200',
      icon: XCircle,
    },
    Approved: {
      bg: 'bg-blue-50',
      text: 'text-blue-800',
      border: 'border-blue-200',
      icon: CheckCircle2,
    },
    Verified: {
      bg: 'bg-indigo-50',
      text: 'text-indigo-800',
      border: 'border-indigo-200',
      icon: FileCheck2,
    },
    Paid: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-800',
      border: 'border-emerald-200',
      icon: Banknote,
    },
    Closed: {
      bg: 'bg-slate-100',
      text: 'text-slate-800',
      border: 'border-slate-300',
      icon: Lock,
    },
    'Clocked In': {
      bg: 'bg-blue-50',
      text: 'text-blue-800',
      border: 'border-blue-200',
      icon: Clock,
    },
    Completed: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-800',
      border: 'border-emerald-200',
      icon: CheckCircle2,
    },
    'Correction Pending': {
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200',
      icon: AlertTriangle,
    },
    Corrected: {
      bg: 'bg-indigo-50',
      text: 'text-indigo-800',
      border: 'border-indigo-200',
      icon: FileCheck2,
    },
    Due: {
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200',
      icon: Clock,
    },
    Overdue: {
      bg: 'bg-red-50',
      text: 'text-red-800',
      border: 'border-red-200',
      icon: AlertTriangle,
    },
    'Pending Confirmation': {
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200',
      icon: Clock,
    },
    Confirmed: {
      bg: 'bg-blue-50',
      text: 'text-blue-800',
      border: 'border-blue-200',
      icon: CheckCircle2,
    },
    Discrepancy: {
      bg: 'bg-red-50',
      text: 'text-red-800',
      border: 'border-red-200',
      icon: AlertTriangle,
    },
    Reconciled: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-800',
      border: 'border-emerald-200',
      icon: CheckCircle2,
    },
  };

  const c = config[status] || config.Draft;
  const Icon = c.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${c.bg} ${c.text} ${c.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
