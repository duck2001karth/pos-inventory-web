import {Suspense} from 'react';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requireUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {auditActions,auditEntities,auditChanges,auditFieldLabels,canViewUserAudit,redactAudit} from '@/lib/services/user-audit';
import PageLoading from '@/components/ui/page-loading';
import {ArrowLeft} from 'lucide-react';
type Props={params:Promise<{id:string}>};
async function Content({params}:Props){
  const user=await requireUser();if(!canViewUserAudit(user.role))return <main className="p-6">Solo ADMIN puede consultar este registro.</main>;
  const {id}=await params,row=await prisma.auditLog.findUnique({where:{id},include:{actor:{select:{name:true,email:true,role:true}}}});if(!row)notFound();
  const details=redactAudit(row.details),changes=auditChanges(row.details);
  const target=row.entityId;
  const related=row.entityType==='Device'&&target?'/inventario/'+encodeURIComponent(target):row.entityType==='DeviceBatch'&&target?'/movimientos?q='+encodeURIComponent(target):row.entityType==='DeviceDeletion'?'/movimientos/eliminados':row.entityType==='PhysicalCount'&&target?'/inventario-fisico/'+encodeURIComponent(target):row.entityType==='Location'?'/almacenes':row.entityType==='User'?'/usuarios':null;
  return <main className="w-full space-y-5 px-4 py-6 sm:px-6 xl:px-8"><Link href="/auditoria-usuarios" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--app-accent)]"><ArrowLeft size={17}/> Volver a auditoría</Link><header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-bold">{auditActions[row.action]??row.action}</h1><p className="text-sm text-[var(--app-muted)]">{auditEntities[row.entityType]??row.entityType} · {new Intl.DateTimeFormat('es-BO',{dateStyle:'full',timeStyle:'medium',timeZone:'America/La_Paz'}).format(row.createdAt)}</p></div>{related&&<Link href={related} className="app-secondary">Consultar registro relacionado</Link>}</header>
  <section className="app-panel grid gap-4 p-5 sm:grid-cols-3"><div><p className="text-xs text-[var(--app-muted)]">Responsable</p><p className="font-semibold">{row.actor?.name??'Sistema / sin usuario'}</p><p className="break-all text-xs text-[var(--app-muted)]">{row.actor?.email}</p></div><div><p className="text-xs text-[var(--app-muted)]">Identificador de entidad</p><p className="break-all font-mono text-sm">{target??'—'}</p></div><div><p className="text-xs text-[var(--app-muted)]">ID de auditoría</p><p className="break-all font-mono text-sm">{row.id}</p></div></section>
  {changes.length>0&&<section className="app-panel overflow-hidden"><h2 className="border-b border-[var(--app-border)] p-4 font-bold">Cambios registrados</h2><div className="divide-y divide-[var(--app-border)]">{changes.map(c=><div key={c.field} className="grid gap-2 p-4 sm:grid-cols-[minmax(0,0.6fr)_minmax(0,1fr)_minmax(0,1fr)]"><p className="font-semibold">{auditFieldLabels[c.field]??c.field}</p><div className="min-w-0 rounded-lg bg-[var(--app-danger-soft)] p-3 text-[var(--app-danger)]"><p className="text-xs font-semibold">Antes</p><p className="whitespace-pre-wrap break-words text-sm">{c.before}</p></div><div className="min-w-0 rounded-lg bg-[var(--app-success-soft)] p-3 text-[var(--app-success)]"><p className="text-xs font-semibold">Después</p><p className="whitespace-pre-wrap break-words text-sm">{c.after}</p></div></div>)}</div></section>}
  <section className="app-panel space-y-3 p-5"><h2 className="font-bold">Datos guardados en el evento</h2><p className="text-xs text-[var(--app-muted)]">Los secretos y contraseñas se ocultan. Los eventos antiguos pueden contener menos campos.</p><pre className="max-h-[65vh] overflow-auto rounded-xl bg-[var(--app-inset)] p-4 whitespace-pre-wrap break-all text-xs">{JSON.stringify(details,null,2)}</pre></section></main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading label="Cargando detalle..."/>}><Content {...props}/></Suspense>;}
