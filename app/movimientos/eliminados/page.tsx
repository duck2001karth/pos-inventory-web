import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowLeft, Archive, CheckCircle2 } from 'lucide-react';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { canDeleteDevice } from '@/lib/services/device-operations';
import StatusBadge from '@/components/ui/status-badge';
import PageLoading from '@/components/ui/page-loading';

const snapshotSchema = z.object({
  reason: z.string(),
  device: z.object({
    internalCode: z.string(), serialNumber: z.string().nullable(), imei: z.string().nullable(), imei2: z.string().nullable(),
    status: z.string(), notes: z.string().nullable(), createdAt: z.iso.datetime(),
    model: z.object({ brand: z.string(), model: z.string() }),
    currentLocation: z.object({ name: z.string(), code: z.string() }),
  }),
  movementCount: z.number(),
  movements: z.array(z.object({
    id: z.string(), type: z.string(), createdAt: z.iso.datetime(), actor: z.object({ name: z.string() }),
    fromLocation: z.object({ name: z.string() }).nullable(), toLocation: z.object({ name: z.string() }).nullable(),
    previousStatus: z.string().nullable(), newStatus: z.string().nullable(),
    reference: z.string().nullable(), notes: z.string().nullable(), recipient:z.string().nullable().optional(), batchId:z.string().nullable().optional(),
  })),
});
const labels: Record<string,string> = { RECEIPT: 'Ingreso', TRANSFER: 'Transferencia', DISPATCH: 'Salida', ASSIGNMENT: 'Asignación', RETURN: 'Devolución', STATUS_CHANGE: 'Cambio de estado', ADJUSTMENT: 'Ajuste' };
const format = (value: string | Date) => new Intl.DateTimeFormat('es-BO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/La_Paz'}).format(new Date(value));
type Props = { searchParams: Promise<{ page?: string; deleted?: string }> };
async function Content({searchParams}: Props) {
  const user = await requireUser();
  if (!canDeleteDevice(user.role)) return <main className="p-8">Solo un administrador puede consultar las eliminaciones.</main>;
  const params = await searchParams;
  const n = Number(params.page ?? 1);
  const where = { action: 'DELETE' as const, entityType: 'DeviceDeletion' };
  const total = await prisma.auditLog.count({where});
  const pages = Math.max(1,Math.ceil(total/10));
  const page = Math.min(pages, Number.isSafeInteger(n)&&n>0?n:1);
  const records = await prisma.auditLog.findMany({where, orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(page-1)*10,take:10,include:{actor:{select:{name:true}}}});
  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
    <Link href="/movimientos" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--app-accent)]"><ArrowLeft size={17}/> Volver a movimientos</Link>
    <header><h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl"><Archive className="shrink-0 text-[var(--app-accent)]"/> POS eliminados</h1><p className="mt-2 text-sm text-[var(--app-muted)]">Respaldo de las fichas y movimientos eliminados. Solo lectura; no permite restauración automática.</p></header>
    {params.deleted==='1'&&<p role="status" className="app-feedback app-feedback-success flex items-center gap-2"><CheckCircle2 size={18}/> POS eliminado. El historial quedó respaldado en auditoría.</p>}
    <p className="text-sm text-[var(--app-muted)]">{total} eliminaciones registradas</p>
    {records.length===0&&<p className="app-panel p-6 text-sm">No hay POS eliminados.</p>}
    {records.map(record=>{
      const result=snapshotSchema.safeParse(record.details);
      if(!result.success)return <article key={record.id} className="app-panel p-5"><p className="font-semibold">{format(record.createdAt)} · {record.actor?.name ?? 'Usuario no disponible'}</p><p className="mt-2 text-sm text-[var(--app-warning)]">Respaldo con formato no reconocido. ID de auditoría: {record.id}</p></article>;
      const {device,reason,movements,movementCount}=result.data;
      return <article key={record.id} className="app-panel space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h2 className="break-all text-lg font-bold">{device.serialNumber ?? 'Sin S/N'} · {device.model.brand} {device.model.model}</h2><p className="break-all font-mono text-xs text-[var(--app-muted)]">{device.internalCode}</p></div><span className="rounded-full bg-[var(--app-danger-soft)] px-3 py-1 text-xs font-semibold text-[var(--app-danger)]">Eliminado</span></div>
        <div className="grid gap-3 sm:grid-cols-2 text-sm"><div><p className="text-xs text-[var(--app-muted)]">Eliminado por</p><p>{record.actor?.name ?? 'Usuario no disponible'} · {format(record.createdAt)}</p></div><div><p className="text-xs text-[var(--app-muted)]">Última ubicación</p><p>{device.currentLocation.name} ({device.currentLocation.code})</p></div><div className="sm:col-span-2"><p className="text-xs text-[var(--app-muted)]">Motivo</p><p className="whitespace-pre-wrap break-words">{reason}</p></div></div>
        <details className="rounded-xl border border-[var(--app-border)] p-4"><summary className="cursor-pointer text-sm font-semibold">Ver ficha y {movementCount} movimientos respaldados</summary><div className="mt-4 grid gap-3 text-sm sm:grid-cols-2"><div>IMEI 1: {device.imei ?? '—'}</div><div>IMEI 2: {device.imei2 ?? '—'}</div><div>Estado anterior: <StatusBadge status={device.status}/></div><div>Registrado: {format(device.createdAt)}</div><p className="whitespace-pre-wrap break-words sm:col-span-2">Observaciones: {device.notes ?? '—'}</p></div>
        <ol className="mt-4 space-y-2">{movements.map(m=><li key={m.id} className="rounded-xl bg-[var(--app-inset)] p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{labels[m.type]??m.type}</strong><time className="text-xs text-[var(--app-muted)]">{format(m.createdAt)}</time></div><p>{m.fromLocation?.name??'Origen inicial'} → {m.toLocation?.name??'Sin destino'}</p><p className="text-xs text-[var(--app-muted)]">Responsable: {m.actor.name}</p><div className="mt-1 flex flex-wrap items-center gap-1">{m.previousStatus&&<StatusBadge status={m.previousStatus}/>} {m.newStatus&&<StatusBadge status={m.newStatus}/>}</div>{m.recipient&&<p>Comercio/responsable: {m.recipient}</p>}{m.batchId&&<p className="break-all text-xs">Lote: {m.batchId}</p>}{m.reference&&<p>Referencia: {m.reference}</p>}{m.notes&&<p className="whitespace-pre-wrap break-words">{m.notes}</p>}</li>)}</ol></details>
      </article>;
    })}
    <nav aria-label="Paginación eliminaciones" className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm">Página {page} de {pages}</span><div className="flex gap-2">{page>1&&<Link href={'?page='+(page-1)} className="app-secondary">Anterior</Link>}{page<pages&&<Link href={'?page='+(page+1)} className="app-secondary">Siguiente</Link>}</div></nav>
  </main>;
}
export default function DeletedDevicesPage(props:Props){return <Suspense fallback={<PageLoading label="Cargando eliminaciones..."/>}><Content {...props}/></Suspense>;}
