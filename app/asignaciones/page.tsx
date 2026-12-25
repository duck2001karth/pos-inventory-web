import { Suspense } from 'react';
import OperationPage from '@/components/operations/operation-page';
import PageLoading from '@/components/ui/page-loading';
async function Content({searchParams}:{searchParams:Promise<{modo?:string;deviceId?:string}>}){const p=await searchParams;return <OperationPage mode={p.modo==='devolucion'?'RETURN':'ASSIGNMENT'} deviceId={typeof p.deviceId==='string'?p.deviceId:undefined}/>;}
export default function Page(props:{searchParams:Promise<{modo?:string;deviceId?:string}>}){return <Suspense fallback={<PageLoading label="Preparando asignaciones..."/>}><Content {...props}/></Suspense>;}
