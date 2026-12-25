'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, Copy, Trash2, Check } from 'lucide-react';
import AlertDialog from '@/components/ui/alert-dialog';
import Button from '@/components/ui/button';
import { canDeleteStatus } from '@/lib/services/device-operations';

export function CopyValue({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState('');
  async function copy() {
    try { await navigator.clipboard.writeText(value); setStatus('Copiado'); }
    catch { setStatus('Selecciona y copia el valor manualmente'); }
  }
  return <div className="flex flex-wrap items-start gap-1"><span className="min-w-0 flex-1 break-all font-mono">{value}</span><button type="button" aria-label={'Copiar '+label} title={'Copiar '+label} onClick={() => void copy()} className="rounded-lg p-1 text-[var(--app-muted)] hover:bg-[var(--app-hover)]">{status === 'Copiado' ? <Check size={16}/> : <Copy size={16}/>}</button>{status && <span role="status" className="w-full text-xs text-[var(--app-muted)]">{status}</span>}</div>;
}
export default function DeviceActions({ device, canRetire, canDelete }: {
  device: { id: string; internalCode: string; status: string; updatedAt: string }; canRetire: boolean; canDelete: boolean;
}) {
  const router = useRouter();
  const [action, setAction] = useState<'retire'|'delete'|null>(null);
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  function open(a: 'retire'|'delete') { setError(''); setReason(''); setConfirmation(''); setAction(a); }
  async function submit() {
    if (loading || !action) return;
    const permanent = action === 'delete';
    if (permanent && (reason.trim().length < 10 || confirmation.trim() !== device.internalCode)) return;
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/devices/'+encodeURIComponent(device.id)+(permanent?'/permanent':''), {
        method: 'DELETE', ...(permanent ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason, confirmation, expectedUpdatedAt: device.updatedAt }) } : {}),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success !== true) throw new Error(result.error ?? 'No fue posible confirmar la operación. Comprueba el historial.');
      setAction(null);
      if (permanent) router.replace('/movimientos/eliminados?deleted=1');
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Error de conexión.'); }
    finally { setLoading(false); }
  }
  if (!canRetire && !canDelete) return null;
  return <section className="app-panel space-y-4 p-5">
    <h2 className="font-bold">Administración del dispositivo</h2>
    {canRetire && device.status !== 'RETIRED' && device.status !== 'ASSIGNED' && <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex-1 min-w-48"><p className="font-semibold text-sm">Retirar POS</p><p className="text-xs text-[var(--app-muted)]">Cambia su estado a retirado sin eliminar su ficha.</p></div><Button variant="secondary" onClick={() => open('retire')}><Archive size={16}/> Retirar</Button></div>}
    {canDelete && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-danger)] p-4"><div className="min-w-48 flex-1"><p className="text-sm font-semibold text-[var(--app-danger)]">Eliminar POS del inventario</p><p className="mt-1 text-xs text-[var(--app-muted)]">Solo administrador. Se conserva una copia de la ficha y del historial en el registro de eliminaciones.</p>{!canDeleteStatus(device.status) && <p className="mt-1 text-xs text-[var(--app-warning)]">Disponible únicamente para POS en almacén o retirados.</p>}</div><Button variant="danger" disabled={!canDeleteStatus(device.status)} onClick={() => open('delete')}><Trash2 size={17}/> Eliminar POS</Button></div>}
    <AlertDialog open={action !== null} title={action === 'delete' ? '¿Eliminar POS definitivamente?' : '¿Retirar este POS?'} description={action === 'delete' ? 'El equipo y sus movimientos dejarán de aparecer en el inventario activo. La copia quedará en auditoría y no podrá restaurarse automáticamente.' : 'Se cambiará el estado a Retirado y se conservará todo el historial.'} destructive confirmText={action === 'delete' ? 'Eliminar definitivamente' : 'Retirar POS'} loading={loading} error={error} confirmDisabled={action === 'delete' && (reason.trim().length < 10 || confirmation.trim() !== device.internalCode)} onCancel={() => setAction(null)} onConfirm={() => void submit()}>
      {action === 'delete' && <div className="space-y-3"><label className="block text-sm font-semibold">Motivo de eliminación<textarea disabled={loading} rows={3} maxLength={500} className="app-field mt-1 w-full" value={reason} onChange={e => setReason(e.target.value)} placeholder="Explica por qué se elimina (mínimo 10 caracteres)"/></label><p className="text-xs text-[var(--app-muted)]">Copia y escribe el código completo para confirmar:</p><CopyValue value={device.internalCode} label="código interno"/><input aria-label="Confirma código interno" className="app-field w-full" disabled={loading} maxLength={100} autoComplete="off" value={confirmation} onChange={e => setConfirmation(e.target.value)}/></div>}
    </AlertDialog>
  </section>;
}
