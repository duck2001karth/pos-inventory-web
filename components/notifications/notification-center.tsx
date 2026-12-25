'use client';
import {useEffect,useRef,useState,useCallback} from 'react';
import Link from 'next/link';
import {Bell,AlertTriangle,Check,CheckCheck,RefreshCw,Warehouse,ClipboardCheck,Wrench,PackageSearch,Users,ScanLine,ArrowRight} from 'lucide-react';
import Button from '@/components/ui/button';
import type {Alert,AlertCategory} from '@/lib/services/notifications';
export const notificationsChanged='pos-notifications-changed';
const icons={stock:Warehouse,quality:ScanLine,repair:Wrench,lost:PackageSearch,assignment:Users,count:ClipboardCheck};
const categoryLabels={stock:'Stock',quality:'Calidad de datos',repair:'Reparación',lost:'Extraviados',assignment:'Asignaciones',count:'Conteos físicos'};
export default function NotificationCenter({initial}:{initial:Alert[]}){
  const [alerts,setAlerts]=useState(initial),[filter,setFilter]=useState<'all'|'unread'|AlertCategory>('all'),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const lock=useRef(false);
  const unread=alerts.filter(a=>!a.read).length,filtered=alerts.filter(a=>filter==='all'||(filter==='unread'?!a.read:a.category===filter));
  const refresh=useCallback(async()=>{
    const r=await fetch('/api/notificaciones',{cache:'no-store'}),data=await r.json().catch(()=>({}));
    if(!r.ok||!Array.isArray(data.alerts))throw Error(data.error??'No se pudieron consultar las alertas.');
    setAlerts(data.alerts);window.dispatchEvent(new Event(notificationsChanged));
  },[]);
  const run=useCallback(async(key?:string)=>{
    if(lock.current)return;lock.current=true;setBusy(true);setError('');
    try{if(key){const r=await fetch('/api/notificaciones',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(key==='all'?{action:'all'}:{action:'read',key})});const data=await r.json().catch(()=>({}));if(!r.ok||data.success!==true)throw Error(data.error??'No se pudo guardar.');}await refresh();}
    catch(e){setError(e instanceof Error?e.message:'Error de conexión');}finally{lock.current=false;setBusy(false);}
  },[refresh]);
  useEffect(()=>{const interval=window.setInterval(()=>{if(document.visibilityState==='visible')void run();},120000);return()=>window.clearInterval(interval);},[run]);
  return <div className="space-y-5">
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[{label:'Alertas activas',n:alerts.length,c:'var(--app-fg)'},{label:'Sin leer',n:unread,c:'var(--app-accent)'},{label:'Críticas',n:alerts.filter(a=>a.level==='danger').length,c:'var(--app-danger)'},{label:'Para revisar',n:alerts.filter(a=>a.level==='warning').length,c:'var(--app-warning)'}].map(s=><div key={s.label} className="app-panel p-4"><p className="text-xs text-[var(--app-muted)]">{s.label}</p><p className="mt-2 text-3xl font-bold" style={{color:s.c}}>{s.n}</p></div>)}</section>
    <section className="app-panel overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] p-4"><div className="flex flex-wrap gap-2"><Button variant={filter==='all'?'primary':'secondary'} onClick={()=>setFilter('all')}>Todas</Button><Button variant={filter==='unread'?'primary':'secondary'} onClick={()=>setFilter('unread')}>Sin leer ({unread})</Button><select aria-label="Categoría de alertas" className="app-field !w-auto" value={filter==='all'||filter==='unread'?'':filter} onChange={e=>setFilter((e.target.value||'all') as typeof filter)}><option value="">Categoría</option>{Object.entries(categoryLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div><div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={busy} onClick={()=>void run()}><RefreshCw size={17}/> Actualizar</Button><Button variant="secondary" disabled={busy||!unread} onClick={()=>void run('all')}><CheckCheck size={17}/> Marcar todas</Button></div></div>
    {error&&<p role="alert" className="app-feedback app-feedback-danger m-4">{error}</p>}
    {filtered.length===0?<div className="p-8 text-center text-[var(--app-muted)]"><Bell className="mx-auto mb-2" size={28}/><p>No hay alertas en esta vista.</p></div>:<div className="divide-y divide-[var(--app-border)]">{filtered.map(a=>{const Icon=icons[a.category];return <article key={a.key} className={'flex flex-wrap items-start gap-3 p-4 '+(a.read?'':'bg-[var(--app-inset)]')}><div className={'shrink-0 rounded-xl p-3 '+(a.level==='danger'?'bg-[var(--app-danger-soft)] text-[var(--app-danger)]':a.level==='warning'?'bg-[var(--app-warning-soft)] text-[var(--app-warning)]':'bg-[var(--app-accent-soft)] text-[var(--app-accent)]')}><Icon size={21}/></div><div className="min-w-0 flex-1 basis-48"><p className="flex flex-wrap items-center gap-2 font-semibold">{a.title}{!a.read&&<span className="h-2 w-2 rounded-full bg-[var(--app-accent)]" aria-label="Sin leer"/>}</p><p className="mt-1 break-words text-sm text-[var(--app-muted)]">{a.detail}</p><p className="mt-1 text-xs text-[var(--app-muted)]">{categoryLabels[a.category]} · {a.read?'Leída':'Sin leer'}</p></div><div className="flex flex-wrap gap-2"><Link href={a.href} className="app-secondary">Revisar <ArrowRight size={15}/></Link>{!a.read&&<Button variant="secondary" disabled={busy} onClick={()=>void run(a.key)}><Check size={16}/> Leída</Button>}</div></article>})}</div>}</section>
    <p className="flex items-start gap-2 text-xs text-[var(--app-muted)]"><AlertTriangle size={15} className="shrink-0"/> Las alertas se calculan con los datos actuales: stock ≤ 5, reparaciones sin actualizar 7 días y asignaciones de 30 días. Una condición no resuelta vuelve a avisar al día siguiente; marcarla leída no modifica el inventario.</p>
  </div>;
}
