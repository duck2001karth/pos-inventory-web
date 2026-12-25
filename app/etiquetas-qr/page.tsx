import {Suspense} from 'react';
import {requireUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {labelSelect} from '@/lib/services/label-query';
import LabelPicker from '@/components/labels/label-picker';
import PageLoading from '@/components/ui/page-loading';
type Props={searchParams:Promise<{deviceId?:string}>};
async function Content({searchParams}:Props){
  const user=await requireUser();const p=await searchParams;
  const initialId=typeof p.deviceId==='string'&&p.deviceId.length<=100?p.deviceId:'';
  const [locations,devices,initial]=await Promise.all([prisma.location.findMany({select:{id:true,name:true,code:true},orderBy:{name:'asc'}}),prisma.device.findMany({select:labelSelect,orderBy:[{createdAt:'desc'},{id:'desc'}],take:31}),initialId?prisma.device.findUnique({where:{id:initialId},select:labelSelect}):Promise.resolve(null)]);
  return <main className="w-full space-y-5 px-4 py-6 sm:px-6 xl:px-8"><header><h1 className="text-3xl font-bold tracking-tight">Etiquetas QR</h1><p className="mt-1 text-sm text-[var(--app-muted)]">Selecciona equipos e imprime sus etiquetas para escanearlos en movimientos o inventario físico.</p></header><LabelPicker locations={locations} initialRows={devices.slice(0,30)} initialMore={devices.length>30} initial={initial??undefined} canPrint={user.role!=='VIEWER'}/></main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading label="Preparando etiquetas QR..."/>}><Content {...props}/></Suspense>;}
