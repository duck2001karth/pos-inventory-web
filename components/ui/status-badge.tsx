type StatusBadgeProps = { status: string };

export const statusLabels: Record<string, string> = {
  IN_STOCK: 'En almacén', ASSIGNED: 'Asignado', IN_TRANSIT: 'En tránsito',
  IN_REPAIR: 'En reparación', RETIRED: 'Retirado', LOST: 'Extraviado',
};

const tones: Record<string, string> = {
  IN_STOCK: 'bg-[var(--app-success-soft)] text-[var(--app-success)]',
  ASSIGNED: 'bg-[var(--app-accent-soft)] text-[var(--app-accent)]',
  IN_TRANSIT: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
  IN_REPAIR: 'bg-[var(--app-warning-soft)] text-[var(--app-warning)]',
  RETIRED: 'bg-[var(--app-hover)] text-[var(--app-muted)]',
  LOST: 'bg-[var(--app-danger-soft)] text-[var(--app-danger)]',
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  return <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-tight ${tones[status] ?? tones.RETIRED}`}>
    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current"/>
    <span className="min-w-0">{statusLabels[status] ?? status.replaceAll('_', ' ')}</span>
  </span>;
}
