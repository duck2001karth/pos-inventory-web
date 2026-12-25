import {Suspense} from 'react';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import {prisma} from '@/lib/prisma';
import {requireUser,canMoveDevices,canExportReports} from '@/lib/auth';
import {expectedSchema,readingsSchema,changesSchema} from '@/lib/services/physical-count';
import CountWorkspace from '@/components/physical/count-workspace';
import PageLoading from '@/components/ui/page-loading';
import {ArrowLeft,Download} from 'lucide-react';
type Props={params:Promise<{id:string}>};
const date=(d:Date)=>new Intl.DateTimeFormat('es-BO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/La_Paz'}).format(d);
async function Content({params}:Props){
  const user=await requireUser(),{id}=await params;
  const c=await prisma.physicalCount.findUnique({where:{id}});
  if(!c)notFound();
  const expected=expectedSchema.parse(c.expected),readings=readingsSchema.parse(c.readings),changes=c.changes?changesSchema.parse(c.changes):[];
  return <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6"><Link href="/inventario-fisico" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--app-accent)]"><ArrowLeft size={17}/> Volver a inventario físico</Link><header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight">{c.locationName}</h1><p className="mt-1 text-sm text-[var(--app-muted)]">Iniciado: {date(c.createdAt)} · {c.createdByName}</p>{c.closedAt&&<p className="mt-1 text-sm text-[var(--app-muted)]">Finalizado: {date(c.closedAt)} · {c.closedByName}</p>}</div>{canExportReports(user.role)&&<a href={'/api/inventario-fisico/'+c.id+'/excel'} className="app-secondary"><Download size={17}/> Descargar Excel</a>}</header>{c.closingNotes&&<p className="app-feedback whitespace-pre-wrap">Observaciones finales: {c.closingNotes}</p>}<CountWorkspace key={c.id+':'+c.revision} id={c.id} initialRevision={c.revision} status={c.status} expected={expected} initialReadings={readings} changes={changes} canEdit={canMoveDevices(user.role)}/></main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading label="Cargando conteo físico..."/>}><Content {...props}/></Suspense>;}
