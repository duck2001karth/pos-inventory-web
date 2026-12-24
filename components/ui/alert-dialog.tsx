"use client";

import { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import Button from './button';

type AlertDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  loading?: boolean;
  tone?: 'warning' | 'info' | 'success';
  onConfirm: () => void;
  onCancel: () => void;
};

export default function AlertDialog({
  open, title, description, confirmText = 'Confirmar', cancelText = 'Cancelar',
  destructive = false, loading = false, tone = 'warning', onConfirm, onCancel,
}: AlertDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCancelRef = useRef(onCancel);

  useEffect(() => { onCancelRef.current = onCancel; }, [onCancel]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cancelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !loading) {
        event.preventDefault();
        onCancelRef.current();
      }
      if (event.key !== 'Tab') return;
      const items = dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled)');
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, loading]);

  if (!open) return null;

  const Icon = destructive ? AlertTriangle : tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle;
  const iconClass = destructive
    ? 'bg-[var(--app-danger-soft)] text-[var(--app-danger)]'
    : tone === 'success'
      ? 'bg-[var(--app-success-soft)] text-[var(--app-success)]'
      : tone === 'info'
        ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300'
        : 'bg-[var(--app-warning-soft)] text-[var(--app-warning)]';

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-[3px]"
      onMouseDown={event => { if (event.target === event.currentTarget && !loading) onCancelRef.current(); }}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
        className="my-auto w-full max-w-[min(100%,28rem)] overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-fg)] shadow-2xl"
      >
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
            <Icon size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 id="alert-dialog-title" className="break-words text-lg font-bold leading-6 tracking-tight sm:text-xl">{title}</h2>
            <p id="alert-dialog-description" className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-[var(--app-muted)]">{description}</p>
          </div>
          <button type="button" disabled={loading} onClick={onCancel} aria-label="Cerrar diálogo"
            className="app-icon-button !h-9 !w-9 shrink-0 border-0 bg-transparent text-[var(--app-muted)] hover:text-[var(--app-fg)] disabled:opacity-40">
            <X size={19} aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-border)] bg-[var(--app-hover)]/50 p-4 sm:flex-row sm:justify-end sm:px-6">
          <Button ref={cancelRef} variant="secondary" disabled={loading} onClick={onCancel} className="w-full sm:w-auto">{cancelText}</Button>
          <Button variant={destructive ? 'danger' : 'primary'} isLoading={loading} onClick={onConfirm} className="w-full sm:w-auto">{confirmText}</Button>
        </div>
      </div>
    </div>
  );
}
