import { CheckCircle2, Clock, AlertCircle, XCircle, Ban } from 'lucide-react';

const STATUS_MAP: Record<
  string,
  { label: string; colorClass: string; Icon: typeof Clock }
> = {
  completed: { label: 'Terminé', colorClass: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
  approved: { label: 'Approuvé', colorClass: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
  approved_simulation: { label: 'Approuvée (simulation)', colorClass: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
  validated: { label: 'Validé', colorClass: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
  transferred: { label: 'Transféré', colorClass: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
  active: { label: 'Actif', colorClass: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
  resolved: { label: 'Résolu', colorClass: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
  pending: { label: 'En attente', colorClass: 'text-amber-700 dark:text-amber-400', Icon: Clock },
  submitted: { label: 'Demande soumise', colorClass: 'text-amber-700 dark:text-amber-400', Icon: Clock },
  verifying: { label: 'En vérification', colorClass: 'text-[#FF6B00] dark:text-[#FF8A00]', Icon: Clock },
  in_review: { label: 'En étude', colorClass: 'text-[#FF6B00] dark:text-[#FF8A00]', Icon: Clock },
  in_progress: { label: 'En cours', colorClass: 'text-[#FF6B00] dark:text-[#FF8A00]', Icon: Clock },
  processing: { label: 'En cours', colorClass: 'text-[#FF6B00] dark:text-[#FF8A00]', Icon: Clock },
  open: { label: 'Ouvert', colorClass: 'text-[#FF6B00] dark:text-[#FF8A00]', Icon: Clock },
  info_requested: { label: 'Infos demandées', colorClass: 'text-amber-700 dark:text-amber-400', Icon: AlertCircle },
  inactive: { label: 'Inactive', colorClass: 'text-slate-600 dark:text-slate-400', Icon: Ban },
  closed: { label: 'Clôturé', colorClass: 'text-slate-600 dark:text-slate-400', Icon: Ban },
  frozen: { label: 'Gelé', colorClass: 'text-slate-600 dark:text-slate-400', Icon: Ban },
  blocked: { label: 'Bloquée', colorClass: 'text-rose-700 dark:text-rose-400', Icon: XCircle },
  rejected: { label: 'Rejeté', colorClass: 'text-rose-700 dark:text-rose-400', Icon: XCircle },
  suspended: { label: 'Suspendu', colorClass: 'text-rose-700 dark:text-rose-400', Icon: XCircle },
};

export function StatusText({ status, className = '' }: { status: string; className?: string }) {
  const entry = STATUS_MAP[status] || {
    label: status,
    colorClass: 'text-slate-600 dark:text-slate-300',
    Icon: Clock,
  };
  const { Icon } = entry;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${entry.colorClass} ${className}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{entry.label}</span>
    </span>
  );
}
