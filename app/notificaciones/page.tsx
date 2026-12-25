import {Suspense} from 'react';
import {requireUser} from '@/lib/auth';
import {loadNotifications} from '@/lib/services/notification-query';
import NotificationCenter from '@/components/notifications/notification-center';
import PageLoading from '@/components/ui/page-loading';
async function Content(){const user=await requireUser(),alerts=await loadNotifications(user.id);return <main className="w-full space-y-5 px-4 py-6 sm:px-6 xl:px-8"><header><h1 className="text-3xl font-bold tracking-tight">Centro de notificaciones</h1><p className="mt-1 text-sm text-[var(--app-muted)]">Prioriza incidencias de stock, equipos y conteos físicos.</p></header><NotificationCenter initial={alerts}/></main>;}
export default function Page(){return <Suspense fallback={<PageLoading label="Cargando notificaciones..."/>}><Content/></Suspense>;}
