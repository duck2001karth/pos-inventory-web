import Link from 'next/link';
import { ArrowLeftRight, Plus, Warehouse, Search, CheckCircle2, Archive, ChevronLeft, ChevronRight } from 'lucide-react';
import { requireUser, canMoveDevices, canExportReports } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { Prisma, MovementType } from '@/app/generated/prisma/client';
const labels: Record<MovementType,string> = { RECEIPT: 'Ingreso', TRANSFER: 'Transferencia', DISPATCH: 'Salida', ASSIGNMENT: 'Asignación', RETURN: 'Devolución', STATUS_CHANGE: 'Cambio de estado', ADJUSTMENT: 'Ajuste' };
const formatDate = (date: Date) => new Intl.DateTimeFormat('es-BO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/La_Paz'}).format(date);
export default async function MovementsContent({searchParams}: { searchParams: Promise<Record<string,string|string[]|undefined>> }) {
  const user = await requireUser();
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim().slice(0,100) : '';
  const type = typeof params.type === 'string' && Object.hasOwn(labels,params.type) ? params.type as MovementType : undefined;
  const wanted = Number(params.page || 1);
  const where: Prisma.InventoryMovementWhereInput = { ...(type ? {type} : {}), ...(q ? { OR: [
    { device: { internalCode: { contains: q, mode: 'insensitive' } } }, { device: { serialNumber: { contains: q, mode: 'insensitive' } } },
    { device: { imei: { contains: q } } }, { device: { imei2: { contains: q } } }, { reference: { contains: q, mode: 'insensitive' } }, { batchId: { contains: q, mode: 'insensitive' } }, { recipient: { contains: q, mode: 'insensitive' } },
    { actor: { name: { contains: q, mode: 'insensitive' } } },
    { fromLocation: { name: { contains: q, mode: 'insensitive' } } }, { toLocation: { name: { contains: q, mode: 'insensitive' } } },
  ] } : {}) };
  const [total, transfers, matches] = await Promise.all([
    prisma.inventoryMovement.count(), prisma.inventoryMovement.count({ where: { type: 'TRANSFER' } }), prisma.inventoryMovement.count({ where }),
  ]);
  const pages = Math.max(1,Math.ceil(matches/25));
  const page = Math.min(pages,Number.isSafeInteger(wanted)&&wanted>0?wanted:1);
  const recent = await prisma.inventoryMovement.findMany({ where, take: 25, skip: (page-1)*25, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: {
    device: { select: { id: true, internalCode: true, serialNumber: true } }, actor: { select: { name: true } },
    fromLocation: { select: { name: true } }, toLocation: { select: { name: true } },
  } });
  function url(p:number) { const s=new URLSearchParams(); if(q)s.set('q',q); if(type)s.set('type',type); if(p>1)s.set('page',String(p)); return '/movimientos?'+s; }
  return <main className="w-full space-y-5 px-4 py-6 sm:px-6 xl:px-8">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight">Movimientos de inventario</h1><p className="mt-1 text-sm text-[var(--app-muted)]">Consulta ingresos, transferencias y cambios de estado de tus POS.</p></div><div className="flex flex-wrap gap-2">{user.role === 'ADMIN' && <Link href="/movimientos/eliminados" className="app-secondary"><Archive size={18}/> POS eliminados</Link>}{canMoveDevices(user.role) && <><Link href="/transferencias-masivas" className="app-secondary">Transferencia masiva</Link><Link href="/asignaciones" className="app-secondary">Asignar / devolver</Link><Link href="/movimientos/nuevo" className="app-primary"><Plus size={18}/> Nueva transferencia</Link></>}</div></header>
    {params.transferred === '1' && <p role="status" className="app-feedback app-feedback-success flex items-center gap-2"><CheckCircle2 size={18}/> Transferencia registrada. La ubicación y el historial se actualizaron.</p>}
    <div className="grid gap-3 sm:grid-cols-2"><div className="app-panel p-5"><p className="text-sm text-[var(--app-muted)]">Movimientos de POS existentes</p><p className="mt-2 text-3xl font-bold">{total}</p></div><div className="app-panel p-5"><p className="text-sm text-[var(--app-muted)]">Transferencias de POS existentes</p><p className="mt-2 text-3xl font-bold">{transfers}</p></div></div>
    <section className="app-panel overflow-hidden"><div className="space-y-4 border-b border-[var(--app-border)] p-4 sm:p-5"><div className="flex items-center gap-2"><ArrowLeftRight className="text-[var(--app-accent)]" size={21}/><h2 className="min-w-0 flex-1 font-semibold">Historial · {matches} resultados</h2>{canExportReports(user.role)&&<a href={'/api/reports/export?'+new URLSearchParams({type:'movements',movementType:type??'',q})} className="app-secondary">Exportar Excel</a>}</div>
      <form action="/movimientos" className="flex flex-wrap gap-2"><input name="q" defaultValue={q} maxLength={100} aria-label="Buscar movimientos" placeholder="S/N, IMEI, lote, referencia o responsable" className="app-field min-w-0 flex-1 basis-56"/><select name="type" aria-label="Tipo de movimiento" defaultValue={type ?? ''} className="app-field"><option value="">Todos los tipos</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><button className="app-primary"><Search size={17}/> Buscar</button>{(q||type)&&<Link href="/movimientos" className="app-secondary">Limpiar</Link>}</form></div>
      {recent.length === 0 ? <p className="p-8 text-sm text-[var(--app-muted)]">No se encontraron movimientos.</p> : <div className="divide-y divide-[var(--app-border)]">{recent.map(m => <article key={m.id} className="grid gap-3 p-4 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start sm:px-5"><div className="min-w-0"><p className="font-semibold">{labels[m.type]}</p><Link href={'/inventario/'+m.device.id} className="break-all text-sm font-semibold text-[var(--app-accent)]">{m.device.serialNumber ?? m.device.internalCode}</Link><p className="break-all font-mono text-xs text-[var(--app-muted)]">{m.device.internalCode}</p></div><div className="flex items-start gap-2"><Warehouse size={16} className="mt-0.5 shrink-0 text-[var(--app-muted)]"/><div className="min-w-0 break-words"><p>{m.fromLocation?.name ?? 'Origen inicial'} → {m.toLocation?.name ?? m.recipient ?? 'Sin destino'}</p><p className="text-xs text-[var(--app-muted)]">Usuario: {m.actor.name}</p>{m.recipient&&<p className="break-words text-xs">Comercio/responsable: {m.recipient}</p>}{m.reference&&<p className="text-xs">Ref: {m.reference}</p>}{m.batchId&&<Link href={'/movimientos?q='+encodeURIComponent(m.batchId)} className="break-all text-xs text-[var(--app-accent)]">Ver lote {m.batchId.slice(0,13)}…</Link>}{m.notes&&<p className="mt-1 whitespace-pre-wrap text-xs text-[var(--app-muted)]">{m.notes}</p>}</div></div><time dateTime={m.createdAt.toISOString()} className="text-xs text-[var(--app-muted)]">{formatDate(m.createdAt)}</time></article>)}</div>}
      <nav aria-label="Paginación movimientos" className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] p-4 text-sm"><span>Página {page} de {pages}</span><div className="flex gap-2">{page>1&&<Link href={url(page-1)} className="app-secondary"><ChevronLeft size={16}/> Anterior</Link>}{page<pages&&<Link href={url(page+1)} className="app-secondary">Siguiente <ChevronRight size={16}/></Link>}</div></nav>
    </section>
  </main>;
}
