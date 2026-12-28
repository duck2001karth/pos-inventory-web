'use client';
import { useState } from 'react';
import { Camera, CheckCircle2, ChevronLeft, ChevronRight, RotateCw, Scan, ShieldCheck, ZoomIn, ZoomOut, AlertTriangle } from 'lucide-react';
import type { BatchItem } from './batch-types';
import { getFingerprint } from './batch-types';
import { batchFieldErrors, serialWarning } from './batch-validation';
import Button from '@/components/ui/button';
type Field='model'|'serialNumber'|'imei'|'imei2'|'notes';
type Props={item:BatchItem|undefined;disabled:boolean;position:number;total:number;collision:string|null;onNavigate:(d:-1|1)=>void;onUpdate:(field:Field,value:string)=>void;onReviewed:(checked:boolean)=>void;onVerify:()=>void;onRetry:()=>void;onRotate:()=>void;onNextReview:()=>void};
export default function OcrBatchReview({item,disabled,position,total,collision,onNavigate,onUpdate,onReviewed,onVerify,onRetry,onRotate,onNextReview}:Props){
  const [zoom,setZoom]=useState(100);
  if(!item)return <section className="app-panel flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center"><Camera size={32} className="text-[var(--app-muted)]"/><h2 className="font-bold">Revisión de etiquetas</h2><p className="max-w-sm text-sm text-[var(--app-muted)]">Añade fotografías y selecciona una de la cola para comparar el texto detectado con la etiqueta original.</p></section>;
  const locked=disabled||item.status==='saved',errors=batchFieldErrors(item);
  const invalid=Object.keys(errors).length>0;
  const canConfirm=!locked&&!invalid&&!collision&&item.status==='ready'&&item.fingerprint===getFingerprint(item);
  const inputClass='app-field w-full font-mono text-sm';
  const warning=serialWarning(item.data.serialNumber);
  return <section className="app-panel min-w-0 space-y-4 p-4 sm:p-5">
    <header className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h2 className="break-words text-lg font-bold">{item.name}</h2><p className="text-xs text-[var(--app-muted)]">Foto {position} de {total}{item.passes?` · ${item.passes} lecturas OCR`:''}{item.edited?' · Editada manualmente':''}</p></div><div className="flex gap-1"><Button variant="secondary" disabled={position<=1||disabled} onClick={()=>onNavigate(-1)} aria-label="Foto anterior"><ChevronLeft/></Button><Button variant="secondary" disabled={position>=total||disabled} onClick={()=>onNavigate(1)} aria-label="Foto siguiente"><ChevronRight/></Button></div></header>
    <div role="status" className={`rounded-xl px-3 py-2 text-sm break-words ${item.status==='saved'||item.status==='ready'&&!collision?'bg-[var(--app-success-soft)] text-[var(--app-success)]':collision||['invalid','duplicate','error'].includes(item.status)?'bg-[var(--app-warning-soft)] text-[var(--app-warning)]':'bg-[var(--app-hover)]'}`}>{collision||item.message}{item.internalCode&&<span className="block break-all font-mono font-bold">{item.internalCode}</span>}</div>
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1"><p className="text-sm font-semibold">Etiqueta original</p><div className="flex items-center gap-1"><Button variant="ghost" className="!px-2" aria-label="Reducir zoom" disabled={zoom<=100} onClick={()=>setZoom(v=>Math.max(100,v-25))}><ZoomOut/></Button><span className="text-xs tabular-nums">{zoom}%</span><Button variant="ghost" className="!px-2" aria-label="Aumentar zoom" disabled={zoom>=250} onClick={()=>setZoom(v=>Math.min(250,v+25))}><ZoomIn/></Button><Button variant="ghost" className="!px-2" aria-label="Girar 90 grados" disabled={locked} onClick={onRotate}><RotateCw/></Button></div></div>
        <div className="max-h-[56dvh] overflow-auto rounded-xl bg-black">
          <div className="grid aspect-square place-items-center" style={{width:`${zoom}%`}}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.preview} alt={`Etiqueta ${item.name}`} className="h-full w-full object-contain" style={{transform:`rotate(${item.rotation||0}deg)`}}/>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2"><Button variant="secondary" disabled={locked} onClick={onRetry}><Scan/>Repetir OCR</Button><span className="text-xs text-[var(--app-muted)]">Gira si la etiqueta está de lado y vuelve a leerla.</span></div>
        {item.rawText&&<details className="rounded-xl border border-[var(--app-border)] p-3"><summary className="cursor-pointer text-sm font-medium">Texto de las lecturas OCR</summary><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all text-xs text-[var(--app-muted)]">{item.rawText}</pre></details>}
      </div>
      <div className="min-w-0 space-y-3">
        <label className="block space-y-1 text-sm font-semibold">Modelo *
          <select className={inputClass} disabled={locked} value={item.data.model} onChange={e=>onUpdate('model',e.target.value)} aria-invalid={!!errors.model}><option value="">Selecciona el modelo</option><option value="V2s / T5940">V2s / T5940</option><option value="V2 PRO / T5921">V2 PRO / T5921</option></select>
          {errors.model&&<span className="block text-xs text-[var(--app-danger)]">{errors.model}</span>}
          {item.issues?.model&&<span className="block text-xs text-[var(--app-warning)]">{item.issues.model}</span>}
        </label>
        {(['serialNumber','imei','imei2'] as const).map(field=>{
          const label=field==='serialNumber'?'S/N · número de serie *':field==='imei'?'IMEI 1 *':item.data.model==='V2s / T5940'?'IMEI 2 *':'IMEI 2 (opcional)';
          const value=item.data[field];
          return <label key={field} className="block space-y-1 text-sm font-semibold">
            <span className="flex items-center justify-between gap-2">{label}<span className="text-xs font-normal tabular-nums text-[var(--app-muted)]">{value.length}{field!=='serialNumber'?'/15':''}</span></span>
            <input className={inputClass} disabled={locked} inputMode={field==='serialNumber'?'text':'numeric'} autoComplete="off" spellCheck={false} value={value} aria-invalid={!!errors[field]} onChange={e=>onUpdate(field,e.target.value)}/>
            {errors[field]&&<span className="block text-xs text-[var(--app-danger)]">{errors[field]}</span>}
            {field==='serialNumber'&&warning&&<span className="flex gap-1 text-xs font-normal text-[var(--app-warning)]"><AlertTriangle size={14} className="shrink-0"/>{warning}</span>}
            {item.issues?.[field]&&<span className="block text-xs font-normal text-[var(--app-warning)]">OCR: {item.issues[field]}</span>}
            {field!=='serialNumber'&&value&&!errors[field]&&<span className="flex items-center gap-1 text-xs font-normal text-[var(--app-success)]"><CheckCircle2 size={13}/>Formato y Luhn válidos</span>}
          </label>;
        })}
        <label className="block space-y-1 text-sm font-semibold">Observaciones <span className="text-xs font-normal text-[var(--app-muted)]">({item.notes.length}/1000)</span><textarea className="app-field w-full resize-y text-sm" rows={3} maxLength={1000} disabled={locked} value={item.notes} onChange={e=>onUpdate('notes',e.target.value)} placeholder="Estado, faltantes o condición del POS..."/></label>
        {item.status!=='saved'&&<>
          <Button variant="secondary" className="w-full" disabled={locked||invalid} onClick={onVerify}><ShieldCheck/>Comprobar identificadores</Button>
          <label className="flex items-start gap-2 rounded-xl border border-[var(--app-border)] p-3 text-sm"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-[var(--app-accent)]" checked={item.reviewed&&item.status==='ready'&&!collision&&!invalid&&item.fingerprint===getFingerprint(item)} disabled={!canConfirm} onChange={e=>onReviewed(e.target.checked)}/><span><strong>Confirmo que comparé la etiqueta y sus observaciones.</strong><span className="mt-1 block text-xs text-[var(--app-muted)]">La validación no garantiza que el OCR haya leído correctamente.</span></span></label>
          <Button variant="secondary" className="w-full" disabled={disabled||total<=1} onClick={onNextReview}>Siguiente por revisar<ChevronRight/></Button>
        </>}
      </div>
    </div>
  </section>;
}
