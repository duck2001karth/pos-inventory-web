export const POS_NOTES_MAX_LENGTH = 1000;

export const QUICK_POS_OBSERVATIONS = [
  'Batería defectuosa',
  'Batería hinchada',
  'No carga',
  'No enciende',
  'Pantalla rota',
  'Falla táctil',
  'Botones dañados',
  'Sistema lento',
  'Carcasa dañada',
  'No imprime',
  'Sin cargador',
  'Falla de conexión',
] as const;

export type QuickPosObservation = typeof QUICK_POS_OBSERVATIONS[number];

export function hasQuickObservation(notes: string, observation: QuickPosObservation): boolean {
  return notes.split(';').some(part => part.trim() === observation);
}

/**
 * Las observaciones rápidas son frases exactas, separadas por punto y coma.
 * No se elimina ni se modifica el contenido de otras frases.
 * El resultado sigue siendo el campo notes existente de cada POS.
 */
export function toggleQuickObservation(notes: string, observation: QuickPosObservation): string {
  if (hasQuickObservation(notes, observation)) {
    return notes.split(';').filter(part => part.trim() !== observation).join(';').trim();
  }
  const trimmed = notes.trimEnd();
  const next = trimmed.trim()
    ? trimmed + (trimmed.endsWith(';') ? ' ' : '; ') + observation
    : observation;
  return next.length <= POS_NOTES_MAX_LENGTH ? next : notes;
}
