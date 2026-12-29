'use client';
import { useState } from 'react';
import { CheckCircle2, AlertTriangle, Clock3, LoaderCircle, Trash2, Search, ShieldCheck } from 'lucide-react';
import type { BatchItem, BatchStatus } from './batch-types';
import { findLocalCollision, hasAttention, isConfirmed } from './batch-validation';
const normalizeSearch=(value:string)=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const states:Record<BatchStatus,string>={pending:'Pendiente',processing:'Leyendo',review:'Comprobar datos',checking:'Comprobando',ready:'Por confirmar',duplicate:'Duplicada',invalid:'Revisar datos',error:'Error',saving:'Registrando',saved:'Registrada'};
export default function OcrBatchQueue({items,selectedId,disabled,onSelect,onRemove}:{items:BatchItem[];selectedId:string;disabled:boolean;onSelect:(id:string)=>void;onRemove:(id:string)=>void}){
  const [filter,setFilter]=useState('all'),[query,setQuery]=useState('');
  const term=normalizeSearch(query.trim());
  const filtered=items.filter(x=>(!term||[x.name,x.data.serialNumber,x.data.imei,x.data.imei2,x.internalCode,x.notes].some(v=>v&&normalizeSearch(v).includes(term)))&&(filter==='all'||(filter==='pending'&&x.status==='pending')||(filter==='alerts'&&hasAttention(x,items))||(filter==='review'&&x.status==='ready'&&!isConfirmed(x,items)&&!hasAttention(x,items))||(filter==='confirmed'&&isConfirmed(x,items))||(filter==='saved'&&x.status==='saved')||(filter==='notes'&&Boolean(x.notes.trim()))));
  return <section className="app-panel min-w-0 space-y-3 p-3 sm:p-4">
    <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Cola de trabajo</h2><span className="text-xs text-[var(--app-muted)]">{filtered.length}/{items.length}</span></div>
    <label className="flex items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3"><Search size={16} className="shrink-0 text-[var(--app-muted)]"/><input aria-label="Buscar foto, identificador u observación" className="min-w-0 w-full bg-transparent py-2 text-sm outline-none" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar POS o falla"/></label>
    <select aria-label="Filtrar cola" value={filter} onChange={e=>setFilter(e.target.value)} className="app-field w-full text-sm">
      <option value="all">Todos los estados</option><option value="pending">Pendientes de OCR</option><option value="alerts">Con alertas</option><option value="review">Por confirmar</option><option value="confirmed">Confirmadas</option><option value="saved">Registradas</option><option value="notes">Con observaciones</option>
    </select>
    <div className="max-h-[65dvh] space-y-2 overflow-y-auto">
      {filtered.map(item=>{
        const ready=isConfirmed(item,items),problem=hasAttention(item,items),collision=item.status!=='saved'?findLocalCollision(item,items):null;
        const running=['processing','checking','saving'].includes(item.status);
        const Icon=item.status==='saved'?CheckCircle2:problem?AlertTriangle:ready?ShieldCheck:running?LoaderCircle:Clock3;
        const state=item.status==='saved'?'Registrada':collision?'Duplicada en lote':ready?'Confirmada':states[item.status];
        return <div key={item.id} className={`flex items-start gap-1 rounded-xl border p-2 ${selectedId===item.id?'border-[var(--app-accent)] bg-[var(--app-accent-soft)]':'border-[var(--app-border)]'}`}>
          <button type="button" aria-pressed={selectedId===item.id} onClick={()=>onSelect(item.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.preview} alt="" loading="lazy" className="h-14 w-12 shrink-0 rounded-lg bg-black object-contain"/>
            <span className="min-w-0 flex-1"><span title={item.name} className="block truncate text-sm font-semibold">{items.indexOf(item)+1}. {item.name}</span>
              {item.data.serialNumber&&<span className="block truncate text-xs font-mono">{item.data.serialNumber}</span>}
              <span className={`mt-1 flex items-center gap-1 text-xs ${problem?'text-[var(--app-warning)]':item.status==='saved'||ready?'text-[var(--app-success)]':'text-[var(--app-muted)]'}`}><Icon size={13} className={`shrink-0 ${running?'animate-spin':''}`}/>{state}</span>
              {item.notes.trim()&&<span title={item.notes} className="mt-1 block truncate text-[11px] text-[var(--app-muted)]">{item.notes}</span>}
              {problem&&<span className="mt-1 block break-words text-[11px] leading-tight text-[var(--app-muted)]">{collision||item.message}</span>}
            </span>
          </button>
          {item.status!=='saved'&&<button type="button" disabled={disabled} onClick={()=>onRemove(item.id)} aria-label={`Quitar ${item.name}`} className="shrink-0 rounded-lg p-2 text-[var(--app-muted)] hover:text-[var(--app-danger)] disabled:opacity-40"><Trash2 size={16}/></button>}
        </div>;
      })}
      {!filtered.length&&<p className="p-3 text-sm text-[var(--app-muted)]">{items.length?'No hay fotos con este filtro.':'Añade fotografías para empezar.'}</p>}
    </div>
  </section>;
}
