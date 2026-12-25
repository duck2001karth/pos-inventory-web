import {Suspense} from 'react';
import Link from 'next/link';
import {prisma} from '@/lib/prisma';
import {requireUser} from '@/lib/auth';
import {auditActions,auditEntities,canViewUserAudit} from '@/lib/services/user-audit';
import {parseUserAudit,userAuditWhere,userAuditParams,auditTargets} from '@/lib/services/user-audit-query';
import {Download, Search, ShieldCheck, Eye, ChevronLeft, ChevronRight} from 'lucide-react';
import PageLoading from '@/components/ui/page-loading';
const format=(d:Date)=>new Intl.DateTimeFormat('es-BO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/La_Paz'}).format(d);
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
async function Content({searchParams}:Props){
  const user=await requireUser();if(!canViewUserAudit(user.role))return <main className="p-6"><p className="app-feedback app-feedback-warning">Solo ADMIN puede consultar la auditoría de usuarios.</p></main>;
  const params=await searchParams,f=parseUserAudit(params),where=await userAuditWhere(f);
  const [total,actors]=await Promise.all([prisma.auditLog.count({where}),prisma.user.findMany({select:{id:true,name:true,email:true},orderBy:{name:'asc'}})]);
  const n=typeof params.page==='string'?Number(params.page):1,pages=Math.max(1,Math.ceil(total/30)),page=Math.min(pages,Number.isSafeInteger(n)&&n>0?n:1);
  const rows=await prisma.auditLog.findMany({where,skip:(page-1)*30,take:30,orderBy:[{createdAt:'desc'},{id:'desc'}],select:{id:true,action:true,entityType:true,entityId:true,createdAt:true,actor:{select:{name:true,email:true,role:true}}}});
  const targets=await auditTargets(rows);
  return <main className="w-full min-w-0 space-y-5 px-4 py-6 sm:px-6 xl:px-8"><header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight"><ShieldCheck className="shrink-0 text-[var(--app-accent)]"/> Auditoría general de usuarios</h1><p className="mt-1 text-sm text-[var(--app-muted)]">Actividad registrada por usuario, acción y fecha. Solo lectura para administradores.</p></div><a href={'/api/auditoria-usuarios/excel?'+userAuditParams(f)} className="app-secondary"><Download size={18}/> Exportar Excel</a></header>
  <section className="app-panel p-4 sm:p-5"><form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6" action="/auditoria-usuarios">
    <label className="block text-xs font-semibold sm:col-span-2 lg:col-span-3 2xl:col-span-2">Buscar<input name="q" maxLength={100} defaultValue={f.q} placeholder="Usuario, correo, S/N, código, referencia o lote" className="app-field mt-1"/></label>
    <label className="block text-xs font-semibold">Acción<select name="action" className="app-field mt-1" defaultValue={f.action}><option value="">Todas</option>{Object.entries(auditActions).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label className="block text-xs font-semibold">Módulo<select name="entity" className="app-field mt-1" defaultValue={f.entity}><option value="">Todos</option>{Object.entries(auditEntities).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label className="block text-xs font-semibold sm:col-span-2 lg:col-span-1 2xl:col-span-2">Usuario que ejecutó<select name="actor" className="app-field mt-1" defaultValue={f.actor}><option value="">Todos</option>{actors.map(a=><option key={a.id} value={a.id}>{a.name} · {a.email}</option>)}</select></label>
    <label className="block text-xs font-semibold">Desde<input className="app-field mt-1" type="date" name="from" defaultValue={f.from}/></label>
    <label className="block text-xs font-semibold">Hasta<input className="app-field mt-1" type="date" name="to" defaultValue={f.to}/></label>
    <div className="flex flex-wrap items-end gap-2 lg:col-span-1 2xl:col-span-4"><button className="app-primary"><Search size={17}/> Filtrar</button><Link href="/auditoria-usuarios" className="app-secondary">Limpiar</Link></div>
  </form></section>
  <section className="app-panel overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] px-4 py-4 sm:px-5"><h2 className="font-bold">Actividad registrada</h2><p className="text-sm text-[var(--app-muted)]">{total.toLocaleString('es-BO')} registros</p></div>
  {!rows.length?<p className="p-6 text-sm text-[var(--app-muted)]">No se encontraron registros para estos filtros.</p>:<div className="divide-y divide-[var(--app-border)]">{rows.map(r=><article key={r.id} className="grid items-center gap-3 p-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto]"><div><time className="text-xs text-[var(--app-muted)]">{format(r.createdAt)}</time><p className="font-semibold break-words">{r.actor?.name??'Sistema / sin usuario'}</p><p className="break-all text-xs text-[var(--app-muted)]">{r.actor?.email??''}</p></div><div><p className="font-semibold text-sm">{auditActions[r.action]??r.action}</p><p className="text-xs text-[var(--app-muted)]">{auditEntities[r.entityType]??r.entityType}</p></div><div className="min-w-0"><p className="text-sm break-words">{r.entityId?targets.get(r.entityId)??r.entityId:'Sin entidad específica'}</p></div><Link href={'/auditoria-usuarios/'+r.id} className="app-secondary"><Eye size={17}/> Ver detalle</Link></article>)}</div>}
  <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] p-4 text-sm"><span>Página {page} de {pages}</span><div className="flex gap-2">{page>1&&<Link href={'?'+userAuditParams(f,page-1)} className="app-secondary"><ChevronLeft size={16}/> Anterior</Link>}{page<pages&&<Link href={'?'+userAuditParams(f,page+1)} className="app-secondary">Siguiente <ChevronRight size={16}/></Link>}</div></nav></section><p className="text-xs text-[var(--app-muted)]">Se muestran eventos guardados en el sistema; las sesiones anteriores a esta actualización y accesos fallidos no se reconstruyen.</p></main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading label="Cargando auditoría..."/>}><Content {...props}/></Suspense>;}
