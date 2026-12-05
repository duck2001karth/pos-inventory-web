'use client';

import { useState, type FormEvent } from 'react';
import { CheckCircle2, AlertCircle, LoaderCircle, Save } from 'lucide-react';

type Props = {
  device: { id: string; serialNumber: string | null; imei: string | null; imei2: string | null; notes: string | null; status: string; modelId: string; currentLocationId: string };
  models: { id: string; brand: string; model: string }[];
  locations: { id: string; name: string; code: string }[];
};

type Feedback = { kind: 'success' | 'error'; text: string } | null;
const input = 'app-field w-full text-sm';

export default function DeviceEditForm({ device, models, locations }: Props) {
  const [form, setForm] = useState({ ...device });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/devices/' + encodeURIComponent(device.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          serialNumber: form.serialNumber || null,
          imei: form.imei || null,
          imei2: form.imei2 || null,
          notes: form.notes || null,
          status: form.status,
          modelId: form.modelId,
          currentLocationId: form.currentLocationId,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No se pudieron guardar los cambios.');
      setFeedback({ kind: 'success', text: 'Los cambios se guardaron correctamente.' });
    } catch (error) {
      setFeedback({ kind: 'error', text: error instanceof Error ? error.message : 'Error de conexión al guardar.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="app-panel space-y-5 p-4 sm:p-6">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm font-semibold">Número de serie
          <input className={input + ' font-mono'} value={form.serialNumber ?? ''} maxLength={100} onChange={event => setForm({ ...form, serialNumber: event.target.value })} />
        </label>
        <label className="space-y-2 text-sm font-semibold">IMEI 1
          <input className={input + ' font-mono'} inputMode="numeric" value={form.imei ?? ''} maxLength={15} onChange={event => setForm({ ...form, imei: event.target.value.replace(/\\D/g, '').slice(0, 15) })} />
        </label>
        <label className="space-y-2 text-sm font-semibold">IMEI 2
          <input className={input + ' font-mono'} inputMode="numeric" value={form.imei2 ?? ''} maxLength={15} onChange={event => setForm({ ...form, imei2: event.target.value.replace(/\\D/g, '').slice(0, 15) })} />
        </label>
        <label className="space-y-2 text-sm font-semibold">Modelo
          <select className={input} value={form.modelId} onChange={event => setForm({ ...form, modelId: event.target.value })}>
            {models.map(model => <option key={model.id} value={model.id}>{model.brand} {model.model}</option>)}
          </select>
        </label>
        <label className="space-y-2 text-sm font-semibold">Ubicación
          <select className={input} value={form.currentLocationId} onChange={event => setForm({ ...form, currentLocationId: event.target.value })}>
            {locations.map(location => <option key={location.id} value={location.id}>{location.code} · {location.name}</option>)}
          </select>
        </label>
        <label className="space-y-2 text-sm font-semibold">Estado
          <select className={input} value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}>
            {['IN_STOCK', 'ASSIGNED', 'IN_TRANSIT', 'IN_REPAIR', 'RETIRED', 'LOST'].map(status => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
      </div>
      <label className="block space-y-2 text-sm font-semibold">Observaciones
        <textarea className={input + ' resize-y'} rows={3} maxLength={1000} value={form.notes ?? ''} onChange={event => setForm({ ...form, notes: event.target.value })} />
      </label>
      <p className="rounded-xl bg-[var(--app-hover)] p-3 text-xs leading-5 text-[var(--app-muted)]">
        El S/N se conserva completo. Los cambios de estado y ubicación generan un movimiento de inventario para mantener la trazabilidad.
      </p>
      {feedback && (
        <p role={feedback.kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl p-3 text-sm ${feedback.kind === 'success' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-red-500/10 text-red-700 dark:text-red-300'}`}>
          {feedback.kind === 'success' ? <CheckCircle2 size={18} className="shrink-0" /> : <AlertCircle size={18} className="shrink-0" />}
          {feedback.text}
        </p>
      )}
      <div className="flex justify-end">
        <button type="submit" disabled={busy} className="app-primary w-full sm:w-auto">
          {busy ? <><LoaderCircle size={18} className="animate-spin" /> Guardando…</> : <><Save size={18} /> Guardar cambios</>}
        </button>
      </div>
    </form>
  );
}
