import { Suspense } from 'react';
import OperationPage from '@/components/operations/operation-page';
import PageLoading from '@/components/ui/page-loading';
export default function Page(){return <Suspense fallback={<PageLoading label="Preparando transferencias..."/>}><OperationPage mode="TRANSFER"/></Suspense>;}
