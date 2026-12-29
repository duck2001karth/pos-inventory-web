'use client';

import { useId } from 'react';
import { Check, Plus } from 'lucide-react';
import {
  hasQuickObservation,
  POS_NOTES_MAX_LENGTH,
  QUICK_POS_OBSERVATIONS,
  toggleQuickObservation,
} from '@/lib/utils/quick-pos-observations';

type Props = {
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
};

export default function QuickPosObservations({ value, disabled = false, onChange }: Props) {
  const id = useId();
  const selected = QUICK_POS_OBSERVATIONS.filter(observation => hasQuickObservation(value, observation));
  const limitReached = QUICK_POS_OBSERVATIONS.some(observation =>
    !selected.includes(observation) && toggleQuickObservation(value, observation) === value,
  );

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3 rounded-xl border border-[var(--app-border)] p-3">
      <legend className="px-1 text-sm font-bold text-[var(--app-fg)]">Observaciones rápidas</legend>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <p className="text-xs text-[var(--app-muted)]">Marca las fallas. Toca otra vez para quitarlas.</p>
        {selected.length > 0 && (
          <span className="rounded-full bg-[var(--app-accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--app-accent)]">
            {selected.length} {selected.length === 1 ? 'seleccionada' : 'seleccionadas'}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {QUICK_POS_OBSERVATIONS.map(observation => {
          const active = selected.includes(observation);
          const nextValue = toggleQuickObservation(value, observation);
          return (
            <button
              key={observation}
              type="button"
              aria-pressed={active}
              disabled={disabled || (!active && nextValue === value)}
              onClick={() => onChange(nextValue)}
              className={[
                'inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-sm font-medium',
                'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-accent)] disabled:cursor-not-allowed disabled:opacity-50',
                active
                  ? 'border-[var(--app-accent)] bg-[var(--app-accent-soft)] text-[var(--app-accent)]'
                  : 'border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-fg)] hover:bg-[var(--app-hover)]',
              ].join(' ')}
            >
              {active ? <Check size={15} aria-hidden="true" className="shrink-0" /> : <Plus size={15} aria-hidden="true" className="shrink-0 text-[var(--app-muted)]" />}
              <span className="min-w-0 break-words">{observation}</span>
            </button>
          );
        })}
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-xs font-semibold">Observaciones del POS (opcional)</label>
          <span className="text-xs tabular-nums text-[var(--app-muted)]">{value.length}/{POS_NOTES_MAX_LENGTH}</span>
        </div>
        <textarea
          id={id}
          className="app-field w-full resize-y text-base sm:text-sm"
          rows={2}
          maxLength={POS_NOTES_MAX_LENGTH}
          disabled={disabled}
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder="Añade detalles solo si hace falta..."
        />
        {limitReached && <p role="status" className="text-xs text-[var(--app-warning)]">No hay espacio para alguna frase. Quita una observación o acorta el texto.</p>}
      </div>
    </fieldset>
  );
}
