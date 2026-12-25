import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, Smartphone } from 'lucide-react';
import { requireUser, canMoveDevices } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import TransferForm from '@/components/movements/transfer-form';
import PageLoading from '@/components/ui/page-loading';
type Props = { searchParams: Promise<{ deviceId?: string; q?: string }> };
async function Content({ searchParams }: Props) {
  const user = await requireUser();
  if (!canMoveDevices(user.role)) return <main className="p-8">No tienes permisos para registrar transferencias.</main>;
  const params = await searchParams;
  const deviceId = typeof params.deviceId === 'string' ? params.deviceId : '';
  const q = typeof params.q === 'string' ? params.q.trim().slice(0,100) : '';
  const [locations, device, candidates] = await Promise.all([
    prisma.location.findMany({ where: { isActive: true }, select: { id: true, code: true, name: true }, orderBy: { name: 'asc' } }),
    deviceId && deviceId.length < 100 ? prisma.device.findUnique({ where: { id: deviceId }, select: { id: true, internalCode: true, serialNumber: true, status: true, updatedAt: true, currentLocationId: true, currentLocation: { select: { name: true } }, model:{select:{brand:true,model:true}}, imei:true } }) : Promise.resolve(null),
    !deviceId || q ? prisma.device.findMany({
      where: { status: 'IN_STOCK', ...(q ? { OR: [
        { serialNumber: { contains: q, mode: 'insensitive' } }, { internalCode: { contains: q, mode: 'insensitive' } },
        { imei: { contains: q } }, { imei2: { contains: q } },
      ] } : {}) }, take: 31, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, serialNumber: true, internalCode: true, model: { select: { model: true } }, currentLocation: { select: { name: true } } },
    }) : Promise.resolve([]),
  ]);
  return <main className="w-full min-w-0 space-y-5 px-4 py-6 sm:px-6 xl:px-8">
    <Link href="/movimientos" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--app-accent)]"><ArrowLeft size={17}/> Volver a movimientos</Link>
    <header><h1 className="text-3xl font-bold tracking-tight">Nueva transferencia</h1><p className="mt-1 text-sm text-[var(--app-muted)]">Selecciona un POS en almacén y su destino.</p></header>
    {device ? <><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">POS seleccionado</h2><Link href="/movimientos/nuevo" className="text-sm font-semibold text-[var(--app-accent)]">Cambiar dispositivo</Link></div><TransferForm key={device.id + device.updatedAt.toISOString()} locations={locations} initialDevice={{ ...device, updatedAt: device.updatedAt.toISOString() }}/></> :
      <section className="app-panel space-y-4 p-4 sm:p-6">
        {deviceId && <p role="alert" className="app-feedback app-feedback-warning">El POS solicitado ya no está disponible. Busca otro equipo.</p>}
        <form action="/movimientos/nuevo" className="flex flex-col gap-2 sm:flex-row">
          <input aria-label="Buscar POS" name="q" defaultValue={q} maxLength={100} placeholder="S/N, IMEI o código interno" className="app-field min-w-0 flex-1"/>
          <button className="app-primary" type="submit"><Search size={17}/> Buscar</button>
        </form>
        <p className="text-sm text-[var(--app-muted)]">{q ? 'Resultados de búsqueda' : 'POS recientes disponibles'} · {candidates.length > 30 ? 'Más de 30 resultados; afina la búsqueda' : candidates.length + ' equipos'}</p>
        {!candidates.length && <p className="rounded-xl bg-[var(--app-inset)] p-4 text-sm">No se encontraron equipos en almacén.</p>}
        <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">{candidates.slice(0,30).map(d => <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--app-border)] p-3">
          <Smartphone size={20} className="shrink-0 text-[var(--app-accent)]"/>
          <div className="min-w-0 flex-1"><p className="break-all font-semibold">{d.serialNumber || 'Sin S/N'}</p><p className="text-xs text-[var(--app-muted)]">{d.model.model} · {d.currentLocation.name}</p><p className="break-all text-xs text-[var(--app-muted)]">{d.internalCode}</p></div>
          <Link href={'/movimientos/nuevo?deviceId='+encodeURIComponent(d.id)} className="app-secondary">Seleccionar</Link>
        </li>)}</ul>
      </section>}
  </main>;
}
export default function NewMovementPage({ searchParams }: Props) { return <Suspense fallback={<PageLoading label="Preparando transferencia..." />}><Content searchParams={searchParams}/></Suspense>; }
