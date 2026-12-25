"use client";

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import Button from './button';

type AlertDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  loading?: boolean;
  error?: string;
  tone?: 'warning' | 'info' | 'success';
  children?: ReactNode;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function AlertDialog({
  open, title, description, confirmText = 'Confirmar', cancelText = 'Cancelar',
  destructive = false, loading = false, error, tone = 'warning', children, confirmDisabled, onConfirm, onCancel,
}: AlertDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // Native modal keeps underlying content inert, even when opened over another dialog.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => { if (dialog.open) dialog.close(); };
  }, [open]);

  const Icon = destructive ? AlertTriangle : tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle;
  const iconClass = destructive
    ? 'bg-[var(--app-danger-soft)] text-[var(--app-danger)]'
    : tone === 'success'
      ? 'bg-[var(--app-success-soft)] text-[var(--app-success)]'
      : tone === 'info'
        ? 'bg-[var(--app-accent-soft)] text-[var(--app-accent)]'
        : 'bg-[var(--app-warning-soft)] text-[var(--app-warning)]';

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={loading}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!loading) onCancel(); }}
      className="app-alert-dialog"
    >
      <div className="space-y-4 p-5 sm:p-6">
        <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconClass}`}>
          <Icon size={24} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id={titleId} className="break-words text-xl font-bold leading-tight tracking-tight">{title}</h2>
          <p id={descriptionId} className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-[var(--app-muted)]">{description}</p>
        </div>
        {children}
        {error && <p role="alert" className="app-feedback app-feedback-danger">{error}</p>}
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-border)] p-4 sm:flex-row sm:justify-end sm:px-6">
        <Button ref={cancelRef} variant="secondary" disabled={loading} onClick={onCancel} className="w-full sm:w-auto">{cancelText}</Button>
        <Button variant={destructive ? 'danger' : 'primary'} isLoading={loading} disabled={confirmDisabled} onClick={onConfirm} className="w-full sm:w-auto">{confirmText}</Button>
      </div>
    </dialog>
  );
}
