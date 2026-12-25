import Link from 'next/link';
import { ArrowLeftRight, PackageCheck, UserRound, History } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { requireUser, canMoveDevices } from '@/lib/auth';
import { eligibleStatus, type OperationMode } from '@/lib/services/stock-operations';
import { snapshot, stockSelect } from '@/lib/services/stock-operation-query';
import BatchOperationForm from './batch-operation-form';
export default async function OperationPage({mode,deviceId}:{mode:OperationMode;deviceId?:string}) {
  const user=await requireUser();
  const allowed=canMoveDevices(user.role);
  const [locations,row,assignedCount]=await Promise.all([
    prisma.location.findMany({where:{isActive:true},select:{id:true,name:true,code:true},orderBy:{name:'asc'}}),
    allowed&&deviceId&&deviceId.length<=100?prisma.device.findUnique({where:{id:deviceId},select:stockSelect}):Promise.resolve(null),
    mode==='TRANSFER'?Promise.resolve(0):prisma.device.count({where:{status:'ASSIGNED'}}),
  ]);
  const initial=row&&row.status===eligibleStatus(mode)?snapshot(row):undefined;
  const title=mode==='TRANSFER'?'Transferencias masivas':mode==='ASSIGNMENT'?'Asignación de POS':'Devolución de POS';
  return <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight">{title}</h1><p className="mt-1 text-sm text-[var(--app-muted)]">{mode==='TRANSFER'?'Mueve hasta 100 equipos entre almacenes en un solo registro de lote.':mode==='ASSIGNMENT'?'Entrega equipos a un comercio, técnico o responsable.':'Recibe los equipos asignados en almacén o reparación.'}</p></div><Link href={'/movimientos?type='+mode} className="app-secondary"><History size={17}/> Historial</Link></header>
    {mode!=='TRANSFER'&&<><nav aria-label="Tipo de operación" className="flex flex-wrap gap-2"><Link href="/asignaciones" className={mode==='ASSIGNMENT'?'app-primary':'app-secondary'}><UserRound size={17}/> Asignar</Link><Link href="/asignaciones?modo=devolucion" className={mode==='RETURN'?'app-primary':'app-secondary'}><PackageCheck size={17}/> Devolver</Link><Link href="/asignaciones/activas" className="app-secondary">Asignaciones activas ({assignedCount})</Link></nav><p className="text-xs text-[var(--app-muted)]">Mientras un POS está asignado, su almacén corresponde a su última ubicación administrativa, no al stock disponible.</p></>}
    {mode==='TRANSFER'&&<Link href="/movimientos/nuevo" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--app-accent)]"><ArrowLeftRight size={17}/> Transferencia individual</Link>}
    {!allowed?<p className="app-feedback app-feedback-warning">Tu rol es de consulta. Puedes revisar el historial, pero no registrar operaciones.</p>:<>{deviceId&&!initial&&<p className="app-feedback app-feedback-warning">El POS solicitado no está disponible para esta operación.</p>}<BatchOperationForm key={mode+':'+(initial?.id??'')} mode={mode} locations={locations} initial={initial}/></>}
  </main>;
}
