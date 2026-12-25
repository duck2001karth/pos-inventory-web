'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import AlertDialog from '@/components/ui/alert-dialog';
import StatusBadge from '@/components/ui/status-badge';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeftRight, LoaderCircle, Smartphone, Warehouse, ArrowRight } from 'lucide-react';
type Location = { id: string; name: string; code: string };
type Device = { id: string; internalCode: string; serialNumber: string | null; status: string; updatedAt: string; currentLocationId: string; currentLocation: { name: string }; model?:{brand:string;model:string}; imei?:string|null } | null;
export default function TransferForm({ locations, initialDevice }: { locations: Location[]; initialDevice: Device }) {
  const router = useRouter();
  const deviceId = initialDevice?.id ?? '';
  const [confirmTransfer, setConfirmTransfer] = useState(false);
  const [destination, setDestination] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault(); if (loading || !initialDevice || initialDevice.status !== 'IN_STOCK' || !deviceId || !destination) return; setError(''); setConfirmTransfer(true);
  }
  async function transfer() {
    if (loading || !initialDevice) return; setError(''); setLoading(true);
    try {
      const response = await fetch('/api/movimientos', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId, toLocationId: destination, fromLocationId: initialDevice.currentLocationId, expectedUpdatedAt: initialDevice.updatedAt, reference, notes }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success !== true) throw new Error(result.error ?? 'No se pudo confirmar la transferencia. Consulta el historial antes de reintentar.');
      setConfirmTransfer(false); router.replace('/movimientos?transferred=1'); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Error de conexión'); }
    finally { setLoading(false); }
  }
  const target=locations.find(l=>l.id===destination);
  const destinations=locations.filter(x=>x.id!==initialDevice?.currentLocationId);
  return <form onSubmit={submit} className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)]">
    <section className="app-panel min-w-0 space-y-4 p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold"><Smartphone size={20} className="text-[var(--app-accent)]"/> Dispositivo a transferir</h2>
      {!initialDevice?<p role="alert" className="app-feedback app-feedback-warning">Selecciona un POS desde el inventario.</p>:<>
        <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs text-[var(--app-muted)]">Número de serie</p><p className="break-all font-mono text-xl font-bold">{initialDevice.serialNumber??'Sin S/N'}</p>{initialDevice.model&&<p className="text-sm text-[var(--app-muted)]">{initialDevice.model.brand} {initialDevice.model.model}</p>}</div><StatusBadge status={initialDevice.status}/></div>
        <div className="rounded-xl bg-[var(--app-inset)] p-3"><p className="text-xs text-[var(--app-muted)]">Código interno</p><p className="mt-1 break-all font-mono text-sm">{initialDevice.internalCode}</p>{initialDevice.imei&&<><p className="mt-3 text-xs text-[var(--app-muted)]">IMEI 1</p><p className="font-mono text-sm">{initialDevice.imei}</p></>}</div>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center"><div className="min-w-0 rounded-xl border border-[var(--app-border)] p-3"><Warehouse size={17} className="text-[var(--app-accent)]"/><p className="mt-1 text-xs text-[var(--app-muted)]">Origen</p><p className="break-words font-semibold">{initialDevice.currentLocation.name}</p></div><ArrowRight className="hidden text-[var(--app-muted)] sm:block" size={19}/><div className="min-w-0 rounded-xl border border-[var(--app-border)] p-3"><Warehouse size={17} className="text-[var(--app-accent)]"/><p className="mt-1 text-xs text-[var(--app-muted)]">Destino</p><p className="break-words font-semibold">{target?.name??'Por seleccionar'}</p></div></div>
        <Link href={'/inventario/'+initialDevice.id} className="app-secondary w-full">Ver ficha completa</Link>
      </>}
    </section>
    <section className="app-panel min-w-0 space-y-4 p-4 sm:p-5">
      <h2 className="text-lg font-bold">Datos de transferencia</h2>
      {initialDevice&&initialDevice.status!=='IN_STOCK'&&<p role="alert" className="app-feedback app-feedback-warning">Este POS no está en almacén y no se puede transferir.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><label htmlFor="transfer-location" className="text-sm font-semibold">Almacén de destino *</label><select id="transfer-location" required value={destination} onChange={e=>setDestination(e.target.value)} className="app-field w-full"><option value="">Selecciona almacén</option>{destinations.map(x=><option key={x.id} value={x.id}>{x.name} ({x.code})</option>)}</select>{destinations.length===0&&<p className="text-xs text-[var(--app-muted)]">Necesitas otro almacén activo.</p>}</div>
        <div className="space-y-2"><label htmlFor="reference" className="text-sm font-semibold">Referencia (opcional)</label><input id="reference" maxLength={100} value={reference} onChange={e=>setReference(e.target.value)} className="app-field" placeholder="Ej. TR-2026-001"/></div>
      </div>
      <div className="space-y-2"><label htmlFor="notes" className="text-sm font-semibold">Observaciones</label><textarea id="notes" rows={4} maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)} className="app-field" placeholder="Motivo de la transferencia..."/></div>
      {!confirmTransfer&&error&&<p role="alert" className="app-feedback app-feedback-danger flex items-center gap-2"><AlertCircle size={17}/>{error}</p>}
      <div className="flex flex-wrap justify-end gap-3 border-t border-[var(--app-border)] pt-4"><Link href="/movimientos" className="app-secondary">Cancelar</Link><button disabled={loading||!initialDevice||!destination||initialDevice.status!=='IN_STOCK'} type="submit" className="app-primary">{loading?<LoaderCircle className="animate-spin" size={17}/>:<ArrowLeftRight size={17}/>} Revisar transferencia</button></div>
    </section>
    <AlertDialog open={confirmTransfer} title="¿Confirmar transferencia?" description={`POS: ${initialDevice?.serialNumber || initialDevice?.internalCode || ''}\nOrigen: ${initialDevice?.currentLocation.name ?? ''}\nDestino: ${locations.find(l => l.id === destination)?.name ?? ''}`} confirmText="Transferir POS" tone="info" loading={loading} error={error} onCancel={() => { setConfirmTransfer(false); setError(''); }} onConfirm={() => void transfer()} />
  </form>;
}
