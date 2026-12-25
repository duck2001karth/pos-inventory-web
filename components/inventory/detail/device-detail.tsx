import Link from 'next/link';
import { ArrowLeft, ArrowLeftRight, CalendarDays, History, MapPin, Pencil, Smartphone, ShieldCheck, QrCode } from 'lucide-react';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireUser, canManageDevices, canMoveDevices, canRetireDevices } from '@/lib/auth';
import { canDeleteDevice } from '@/lib/services/device-operations';
import StatusBadge from '@/components/ui/status-badge';
import DeviceActions, { CopyValue } from './device-actions';

const movementLabels: Record<string, string> = {
  RECEIPT: 'Ingreso al almacén', DISPATCH: 'Salida', TRANSFER: 'Transferencia',
  ASSIGNMENT: 'Asignación', RETURN: 'Devolución', STATUS_CHANGE: 'Cambio de estado', ADJUSTMENT: 'Ajuste',
};
const formatDate = (value: Date) => new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/La_Paz' }).format(value);
export default async function DeviceDetail({ id }: { id: string }) {
  const user = await requireUser();
  const device = await prisma.device.findUnique({
    where: { id },
    include: {
      model: { select: { brand: true, model: true } },
      currentLocation: { select: { code: true, name: true } },
      _count: { select: { movements: true } },
      movements: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50,
        include: { actor: { select: { name: true } }, fromLocation: { select: { name: true } }, toLocation: { select: { name: true } } } },
    },
  });
  if (!device) notFound();
  const fields = [
    { label: 'Código interno', value: device.internalCode, copy: true },
    { label: 'S/N', value: device.serialNumber, copy: true },
    { label: 'IMEI 1', value: device.imei, copy: true },
    { label: 'IMEI 2', value: device.imei2, copy: true },
    { label: 'Marca', value: device.model.brand },
    { label: 'Modelo', value: device.model.model },
    { label: 'Registrado', value: formatDate(device.createdAt) },
    { label: 'Última actualización', value: formatDate(device.updatedAt) },
  ];
  return <main className="w-full min-w-0 space-y-5 px-4 py-6 pb-12 sm:px-6">
    <Link href="/inventario" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--app-accent)]"><ArrowLeft size={17}/> Volver al inventario</Link>
    <header className="app-panel space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 flex-1 items-start gap-3"><div className="shrink-0 rounded-2xl bg-[var(--app-accent-soft)] p-3 text-[var(--app-accent)]"><Smartphone size={26}/></div><div className="min-w-0"><p className="text-sm text-[var(--app-muted)]">Ficha del dispositivo</p><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{device.model.brand} {device.model.model}</h1><p className="mt-1 break-all font-mono text-sm text-[var(--app-muted)]">{device.serialNumber || 'Sin número de serie'}</p></div></div><StatusBadge status={device.status}/></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-[var(--app-inset)] p-4"><p className="flex items-center gap-2 text-xs text-[var(--app-muted)]"><MapPin size={16}/> {device.status==='ASSIGNED'?'Último almacén':'Ubicación actual'}</p><p className="mt-2 font-semibold">{device.currentLocation.name}</p><p className="text-xs text-[var(--app-muted)]">{device.currentLocation.code}</p></div>
        <div className="rounded-xl bg-[var(--app-inset)] p-4"><p className="flex items-center gap-2 text-xs text-[var(--app-muted)]"><History size={16}/> Movimientos registrados</p><p className="mt-2 text-2xl font-bold tabular-nums">{device._count.movements}</p></div>
        <div className="rounded-xl bg-[var(--app-inset)] p-4"><p className="flex items-center gap-2 text-xs text-[var(--app-muted)]"><CalendarDays size={16}/> Registrado</p><p className="mt-2 text-sm font-semibold">{formatDate(device.createdAt)}</p></div>
      </div>
      {device.status==='ASSIGNED'&&<div className="rounded-xl border border-[var(--app-border)] p-4 text-sm"><p className="font-semibold">Asignación activa · {device.assignedTo??'Registro anterior sin responsable'}</p><p className="text-xs text-[var(--app-muted)]">{device.assignedAt?formatDate(device.assignedAt):'Fecha no registrada'} {device.assignmentReference?'· '+device.assignmentReference:''}</p></div>}
      <nav aria-label="Acciones del dispositivo" className="flex flex-wrap gap-2">
        {user.role!=='VIEWER'&&<Link href={'/etiquetas-qr?deviceId='+encodeURIComponent(id)} className="app-secondary"><QrCode size={17}/> Etiqueta QR</Link>}
        {canManageDevices(user.role) && <Link href={'/inventario/'+id+'/editar'} className="app-secondary"><Pencil size={17}/> Editar ficha</Link>}
        {canMoveDevices(user.role) && device.status === 'IN_STOCK' && <><Link href={'/movimientos/nuevo?deviceId='+encodeURIComponent(id)} className="app-primary"><ArrowLeftRight size={17}/> Transferir</Link><Link href={'/asignaciones?deviceId='+encodeURIComponent(id)} className="app-secondary">Asignar POS</Link></>}
        {canMoveDevices(user.role)&&device.status==='ASSIGNED'&&<Link href={'/asignaciones?modo=devolucion&deviceId='+encodeURIComponent(id)} className="app-primary">Registrar devolución</Link>}
        <Link href={'/movimientos?q='+encodeURIComponent(device.internalCode)} className="app-secondary"><History size={17}/> Todos los movimientos</Link>
        {(user.role === 'ADMIN' || user.role === 'INVENTORY_MANAGER') && <Link href={'/auditoria-calidad?result=all&q='+encodeURIComponent(device.internalCode)} className="app-secondary"><ShieldCheck size={17}/> Revisar calidad</Link>}
      </nav>
    </header>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section className="app-panel space-y-5 p-5"><h2 className="text-lg font-bold">Identificación</h2><dl className="grid gap-4 sm:grid-cols-2">{fields.map(({label,value,copy}) => <div key={label} className={'min-w-0 rounded-xl border border-[var(--app-border)] p-3 '+(label === 'Código interno' ? 'sm:col-span-2' : '')}><dt className="mb-1 text-xs font-medium text-[var(--app-muted)]">{label}</dt><dd className="break-words text-sm font-semibold">{value ? copy ? <CopyValue value={value} label={label}/> : value : label === 'IMEI 2' && device.model.model === 'V2 PRO / T5921' ? 'No aplica' : 'Sin registrar'}</dd></div>)}</dl><div><h3 className="text-sm font-semibold">Observaciones</h3><p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-[var(--app-inset)] p-3 text-sm">{device.notes?.trim() || 'Sin observaciones'}</p></div></section>
      <section className="app-panel p-5"><h2 className="flex items-center gap-2 text-lg font-bold"><History size={20} className="text-[var(--app-accent)]"/> Historial de movimientos</h2><p className="mt-1 text-xs text-[var(--app-muted)]">{Math.min(50,device._count.movements)} de {device._count.movements} movimientos · más recientes primero</p>
      {device.movements.length === 0 ? <p className="mt-5 text-sm text-[var(--app-muted)]">Todavía no se registraron movimientos.</p> : <ol className="mt-5 space-y-5 border-l border-[var(--app-border)] pl-4">{device.movements.map(m => <li key={m.id} className="relative min-w-0 rounded-xl border border-[var(--app-border)] p-3"><span className="absolute -left-[22px] top-4 h-3 w-3 rounded-full border-2 border-[var(--app-surface)] bg-[var(--app-accent)]"/><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{movementLabels[m.type] ?? m.type}</strong><time className="text-xs text-[var(--app-muted)]" dateTime={m.createdAt.toISOString()}>{formatDate(m.createdAt)}</time></div><p className="mt-2 break-words text-sm">{m.fromLocation?.name ?? 'Ingreso inicial'} → {m.toLocation?.name ?? m.recipient ?? 'Sin destino'}</p>{m.newStatus && <div className="mt-2 flex flex-wrap items-center gap-1">{m.previousStatus && <><StatusBadge status={m.previousStatus}/><span className="text-xs text-[var(--app-muted)]">→</span></>}<StatusBadge status={m.newStatus}/></div>}<p className="mt-2 text-xs text-[var(--app-muted)]">Responsable: {m.actor.name}</p>{m.recipient&&<p className="mt-1 break-words text-xs">Comercio/responsable: {m.recipient}</p>}{m.batchId&&<Link href={'/movimientos?q='+encodeURIComponent(m.batchId)} className="text-xs text-[var(--app-accent)]">Ver lote</Link>}{m.reference && <p className="mt-1 break-words text-xs">Referencia: {m.reference}</p>}{m.notes && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{m.notes}</p>}</li>)}</ol>}
      </section>
    </div>
    <DeviceActions device={{id: device.id, internalCode: device.internalCode, status: device.status, updatedAt: device.updatedAt.toISOString()}} canRetire={canRetireDevices(user.role)} canDelete={canDeleteDevice(user.role)}/>
  </main>;
}
