'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, ClipboardCheck, Download, Images, LoaderCircle, PackagePlus, Pause, Trash2 } from 'lucide-react';
import { createSunmiRecognizer } from '../recognize-label';
import type { BatchItem } from './batch-types';
import { emptyData, getFingerprint } from './batch-types';
import { findLocalCollision, hasAttention, isConfirmed, needsDatabaseCheck, normalizeData, validateBatchItem, verifyInDatabase } from './batch-validation';
import OcrBatchUploader from './ocr-batch-uploader';
import OcrBatchQueue from './ocr-batch-queue';
import OcrBatchReview from './ocr-batch-review';
import AlertDialog from '@/components/ui/alert-dialog';
import Button from '@/components/ui/button';
import { exportBatchCsv } from './batch-export';

const MAX_FILES=24, MAX_FILE_BYTES=12*1024*1024, MAX_TOTAL_BYTES=96*1024*1024;
type Operation='ocr'|'check'|'save';
type Dialog={kind:'save'|'clear'|'retry'|'remove'|'leave';id?:string};
type Progress={label:string; done:number; total:number; percent:number};
const errorText=(cause:unknown,fallback:string)=>cause instanceof Error?cause.message:fallback;

export default function OcrBatchRegister(){
  const router=useRouter();
  const itemsRef=useRef<BatchItem[]>([]);
  const reviewRef=useRef<HTMLDivElement>(null);
  const active=useRef(false),mounted=useRef(true),stop=useRef(false);
  const [items,setItems]=useState<BatchItem[]>([]),[selectedId,setSelectedId]=useState('');
  const [operation,setOperation]=useState<Operation|null>(null),[progress,setProgress]=useState<Progress|null>(null);
  const [stopping,setStopping]=useState(false),[feedback,setFeedback]=useState(''),[dialog,setDialog]=useState<Dialog|null>(null);
  const busy=operation!==null;
  function sync(next:BatchItem[]){
    itemsRef.current=next;
    if(mounted.current)setItems(next);
  }
  function patch(id:string,change:Partial<BatchItem>){
    sync(itemsRef.current.map(item=>item.id===id?{...item,...change}:item));
  }
  useEffect(()=>{
    mounted.current=true;stop.current=false;
    return ()=>{mounted.current=false;stop.current=true;itemsRef.current.forEach(item=>URL.revokeObjectURL(item.preview));};
  },[]);
  useEffect(()=>{
    const warn=(event:BeforeUnloadEvent)=>{if(itemsRef.current.some(item=>item.status!=='saved')){event.preventDefault();event.returnValue='';}};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[]);

  function addFiles(files:File[]){
    if(active.current)return;
    const old=itemsRef.current, accepted:BatchItem[]=[];
    let total=old.reduce((sum,item)=>sum+item.file.size,0);
    const refused:Record<string,number>={};
    const reject=(reason:string)=>{refused[reason]=(refused[reason]||0)+1;};
    for(const file of files){
      if(old.length+accepted.length>=MAX_FILES){reject('límite de 24 fotos');continue;}
      if(!/^image\/(jpeg|png|webp|bmp|avif|gif|heic|heif)$/i.test(file.type)&&!(file.type===''&&/\.(jpe?g|png|webp|bmp|avif|gif|heic|heif)$/i.test(file.name))){reject('formato no admitido');continue;}
      if(!file.size||file.size>MAX_FILE_BYTES){reject('archivo vacío o mayor de 12 MB');continue;}
      if(total+file.size>MAX_TOTAL_BYTES){reject('límite de 96 MB por lote');continue;}
      if([...old,...accepted].some(x=>x.file===file)){reject('archivo ya añadido');continue;}
      total+=file.size;
      accepted.push({id:crypto.randomUUID(),file,preview:URL.createObjectURL(file),name:file.name,data:emptyData(),notes:'',reviewed:false,status:'pending',message:'Pendiente de lectura.',fingerprint:'',rotation:0});
    }
    if(accepted.length){sync([...old,...accepted]);setSelectedId(current=>current||accepted[0].id);}
    setFeedback([accepted.length?`${accepted.length} foto(s) añadida(s).`:'',...Object.entries(refused).map(([reason,count])=>`${count} omitida(s): ${reason}.`)].filter(Boolean).join(' '));
  }
  function remove(id:string){
    const item=itemsRef.current.find(x=>x.id===id);
    if(active.current||!item||item.status==='saved')return;
    URL.revokeObjectURL(item.preview);
    const rest=itemsRef.current.filter(x=>x.id!==id);sync(rest);
    if(selectedId===id)setSelectedId(rest[0]?.id??'');
  }
  function clear(savedOnly=false){
    if(active.current)return;
    const rest=savedOnly?itemsRef.current.filter(x=>x.status!=='saved'):[];
    itemsRef.current.filter(x=>!rest.includes(x)).forEach(x=>URL.revokeObjectURL(x.preview));
    sync(rest);setSelectedId(rest[0]?.id??'');setFeedback(savedOnly?'Se retiraron de la cola los POS ya registrados.':'Lote vaciado.');
  }
  function start(kind:Operation,count:number){
    if(active.current||!count)return false;
    active.current=true;stop.current=false;setStopping(false);setOperation(kind);setFeedback('');
    setProgress({label:'Preparando...',done:0,total:count,percent:0});return true;
  }
  function end(message:string){
    active.current=false;
    if(mounted.current){setOperation(null);setProgress(null);setStopping(false);setFeedback(message);}
  }
  function showProgress(label:string,done:number,total:number,percent:number){
    if(mounted.current)setProgress({label,done,total,percent});
  }
  function requestStop(){stop.current=true;setStopping(true);}
  async function checkItem(id:string){
    const item=itemsRef.current.find(x=>x.id===id);
    if(!item||item.status==='saved'||!mounted.current)return false;
    const fingerprint=getFingerprint(item);
    const invalid=validateBatchItem(item);
    if(invalid){patch(id,{status:'invalid',message:invalid,reviewed:false,fingerprint:'',stage:'check'});return false;}
    const collision=findLocalCollision(item,itemsRef.current);
    if(collision){patch(id,{status:'duplicate',message:collision,reviewed:false,fingerprint:'',stage:'check'});return false;}
    patch(id,{status:'checking',message:'Comprobando identificadores en inventario...',stage:'check'});
    try{
      const result=await verifyInDatabase(item);
      if(!mounted.current)return false;
      patch(id,{status:result.duplicate?'duplicate':'ready',message:result.message,fingerprint:result.duplicate?'':fingerprint,reviewed:!result.duplicate&&item.reviewed&&item.fingerprint===fingerprint,stage:'check'});
      return !result.duplicate;
    }catch(cause){
      if(mounted.current)patch(id,{status:'error',fingerprint:'',message:errorText(cause,'No se pudo comprobar el inventario.'),reviewed:false,stage:'check'});
      return false;
    }
  }
  async function process(ids:string[]){
    if(!start('ocr',ids.length))return;
    const recognizer=createSunmiRecognizer();let done=0;
    try{
      for(const id of ids){
        if(stop.current||!mounted.current)break;
        const item=itemsRef.current.find(x=>x.id===id);
        if(!item||item.status==='saved')continue;
        setSelectedId(id);
        patch(id,{status:'processing',message:'Leyendo etiqueta...',reviewed:false,fingerprint:'',stage:'ocr'});
        try {
          const result=await recognizer.recognize(item.file,(percent,label)=>showProgress(label,done,ids.length,percent),item.rotation||0);
          if(!mounted.current)break;
          patch(id,{data:normalizeData(result.data),status:'review',message:'Lectura terminada. Revisa los identificadores.',issues:result.issues,candidates:result.candidates,rawText:result.rawText,passes:result.passes,edited:false,fingerprint:''});
          await checkItem(id);
        }catch(cause){
          if(mounted.current)patch(id,{status:'error',message:errorText(cause,'No se pudo leer la foto. Puedes corregir los datos manualmente.'),reviewed:false,stage:'ocr'});
        }
        done++;showProgress('Foto finalizada',done,ids.length,0);
      }
    }finally{await recognizer.close();end(`${done} de ${ids.length} fotos analizadas. ${stop.current?'Proceso detenido; las demás siguen pendientes.':'Revisa las lecturas y confirma cada POS.'}`);}
  }
  function edit(field:'model'|'serialNumber'|'imei'|'imei2'|'notes',value:string){
    if(active.current)return;
    const item=itemsRef.current.find(x=>x.id===selectedId);
    if(!item||item.status==='saved')return;
    if(field==='notes')patch(item.id,{notes:value,reviewed:false,...(item.status==='ready'?{message:'Observaciones modificadas. Confirma nuevamente.'}:{})});
    else {
      const data={...item.data,[field]:field==='serialNumber'?value.toUpperCase():value};
      patch(item.id,{data,edited:true,reviewed:false,status:'review',fingerprint:'',message:'Datos modificados. Se validarán al confirmar.'});
    }
  }
  async function confirmAndNext(){
    const item=itemsRef.current.find(x=>x.id===selectedId);
    if(!item||active.current||item.status==='saved'||validateBatchItem(item)||findLocalCollision(item,itemsRef.current))return;
    if(needsDatabaseCheck(item)){
      if(!start('check',1))return;
      let ok=false;
      try{ok=await checkItem(item.id);}finally{end(ok?'Identificadores disponibles.':'No se pudo confirmar. Revisa la incidencia de esta foto.');}
      if(!ok||!mounted.current)return;
    }
    patch(item.id,{reviewed:true,message:'Confirmado. Listo para registrar.'});
    nextReview(item.id);
  }
  function undoConfirmation(){
    if(!active.current&&selectedId)patch(selectedId,{reviewed:false,message:'Confirmación retirada. Revisa y confirma nuevamente.'});
  }
  async function save(){
    const targets=itemsRef.current.filter(x=>isConfirmed(x,itemsRef.current));
    if(!start('save',targets.length))return;
    let done=0,saved=0;
    try{
      for(const target of targets){
        if(stop.current||!mounted.current)break;
        const item=itemsRef.current.find(x=>x.id===target.id);
        if(!item||!isConfirmed(item,itemsRef.current))continue;
        showProgress('Registrando POS...',done,targets.length,0);
        setSelectedId(item.id);patch(item.id,{status:'saving',stage:'save',message:'Registrando en inventario...'});
        try{
          const response=await fetch('/api/devices',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({brand:'SUNMI',model:item.data.model,serialNumber:item.data.serialNumber,imei:item.data.imei,imei2:item.data.imei2,notes:item.notes.trim()})});
          const result:{success?:boolean;error?:string;details?:{field:string;message:string}[];device?:{internalCode?:string}}=await response.json();
          if(!mounted.current)break;
          if(!response.ok){
            const details=Array.isArray(result.details)?result.details.map(x=>x.message).join(' · '):'';
            patch(item.id,{status:response.status===409?'duplicate':'error',message:[result.error||'No se pudo registrar el POS.',details].filter(Boolean).join(' '),reviewed:false,fingerprint:''});continue;
          }
          if(result.success!==true||!result.device?.internalCode)throw new Error('No se recibió confirmación de registro.');
          patch(item.id,{status:'saved',internalCode:result.device.internalCode,message:'Registrado correctamente.'});saved++;
        }catch(cause){
          if(mounted.current)patch(item.id,{status:'error',message:`${errorText(cause,'Conexión interrumpida')} Comprueba el inventario antes de volver a registrar.`,reviewed:false,fingerprint:'',stage:'save'});
        }finally{done++;}
      }
      if(saved&&mounted.current)router.refresh();
    }finally{end(`${saved} de ${targets.length} POS registrados. ${targets.length-saved} no confirmados como registrados; consulta su estado en la cola.`);}
  }
  const selected=items.find(x=>x.id===selectedId), index=items.findIndex(x=>x.id===selectedId);
  const pending=items.filter(x=>x.status==='pending');
  const confirmed=items.filter(x=>isConfirmed(x,items)), ready=items.filter(x=>x.status==='ready'&&!x.reviewed&&!findLocalCollision(x,items));
  const attention=items.filter(x=>hasAttention(x,items)),saved=items.filter(x=>x.status==='saved');
  const size=items.reduce((sum,x)=>sum+x.file.size,0)/(1024*1024);
  const dialogItem=items.find(x=>x.id===dialog?.id);
  const overall=progress?Math.min(100,Math.round((progress.done+progress.percent/100)/progress.total*100)):0;
  function openReview(id:string){
    setSelectedId(id);
    requestAnimationFrame(()=>reviewRef.current?.scrollIntoView({block:'start',behavior:'auto'}));
  }
  function nextReview(currentId=selectedId){
    const all=itemsRef.current, currentIndex=all.findIndex(x=>x.id===currentId);
    const candidates=all.filter(x=>x.status!=='saved'&&x.id!==currentId&&!isConfirmed(x,all));
    const next=candidates.find(x=>all.indexOf(x)>currentIndex)||candidates[0];
    if(next)openReview(next.id);
  }
  return <main className="min-h-screen w-full space-y-4 bg-[var(--app-bg)] px-3 py-5 text-[var(--app-fg)] sm:px-6 lg:px-8">
    <Link href="/inventario/registrar" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--app-accent)]" onClick={e=>{if(busy){e.preventDefault();setFeedback('Detén el proceso y espera que termine la operación actual.');}else if(items.some(x=>x.status!=='saved')){e.preventDefault();setDialog({kind:'leave'});}}}><ArrowLeft size={16}/>Registro individual</Link>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">OCR por lotes</h1><p className="mt-1 text-sm text-[var(--app-muted)]">Carga, compara y registra etiquetas SUNMI. Tú confirmas cada dispositivo.</p></div>
      <Button variant="secondary" disabled={!items.length||busy} onClick={()=>exportBatchCsv(items)}><Download/>Exportar resultados</Button>
    </header>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      {([['Fotos',items.length],['Pendientes',pending.length],['Por confirmar',ready.length],['Confirmadas',confirmed.length],['Con alertas',attention.length],['Registradas',saved.length]] as const).map(([label,count])=><div key={label} className="app-panel px-3 py-3"><p className="text-xs font-medium text-[var(--app-muted)]">{label}</p><p className={`mt-1 text-2xl font-bold tabular-nums ${label==='Con alertas'&&count?'text-[var(--app-warning)]':label==='Registradas'?'text-[var(--app-success)]':''}`}>{count}</p></div>)}
    </div>
    <section className="app-panel space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Fotografías del lote</h2><span className="text-xs tabular-nums text-[var(--app-muted)]">{items.length}/{MAX_FILES} fotos · {size.toFixed(1)}/96 MB</span></div>
      <OcrBatchUploader disabled={busy||items.length>=MAX_FILES} onFiles={addFiles}/>
      {progress&&<div className="space-y-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-hover)] p-3"><div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="flex items-center gap-2 font-medium"><LoaderCircle size={17} className="animate-spin shrink-0"/>{progress.label}</span><span className="tabular-nums">{progress.done}/{progress.total} · {overall}%</span></div><progress aria-label="Progreso del lote" value={overall} max={100} className="h-2 w-full accent-[var(--app-accent)]"/>{stopping&&<p className="text-xs text-[var(--app-muted)]">Se detendrá después de la operación actual.</p>}</div>}
      {feedback&&<p role="status" className="rounded-xl bg-[var(--app-hover)] px-3 py-2 text-sm break-words">{feedback}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={busy||!pending.length} onClick={()=>void process(pending.map(x=>x.id))}><Images/>Analizar pendientes ({pending.length})</Button>
        <Button variant="secondary" disabled={!busy||stopping} onClick={requestStop}><Pause/>Detener</Button>
        <span className="flex-1"/>
        {saved.length>0&&<Button variant="ghost" disabled={busy} onClick={()=>clear(true)}>Retirar registradas</Button>}
        <Button variant="ghost" disabled={busy||!items.length} onClick={()=>setDialog({kind:'clear'})}><Trash2/>Vaciar lote</Button>
      </div>
    </section>
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(250px,0.34fr)_minmax(0,1fr)]">
      <OcrBatchQueue items={items} selectedId={selectedId} disabled={busy} onSelect={openReview} onRemove={id=>setDialog({kind:'remove',id})}/>
      <div ref={reviewRef} className="min-w-0 scroll-mt-24">
      <OcrBatchReview key={selected?.id??'empty'} item={selected} disabled={busy} position={index+1} total={items.length} collision={selected&&selected.status!=='saved'?findLocalCollision(selected,items):null}
        onNavigate={direction=>{const next=items[index+direction];if(next)openReview(next.id);}}
        onUpdate={edit} onConfirm={()=>void confirmAndNext()} onUndoConfirm={undoConfirmation}
        onRetry={()=>selected&&setDialog({kind:'retry',id:selected.id})}
        onRotate={()=>selected&&patch(selected.id,{rotation:((selected.rotation||0)+90)%360})}
        onNextReview={()=>nextReview()}/>
      </div>
    </div>
    <div className="lg:sticky lg:bottom-2 lg:z-10 app-panel flex flex-wrap items-center justify-between gap-3 p-3 shadow-lg">
      <div className="min-w-0"><p className="flex items-center gap-2 text-sm font-bold"><ClipboardCheck size={18} className="shrink-0 text-[var(--app-accent)]"/>{confirmed.length} POS confirmados para registrar</p><p className="mt-1 text-xs text-[var(--app-muted)]">Solo se enviarán los confirmados; los demás permanecerán en el lote.</p></div>
      <Button disabled={busy||!confirmed.length} onClick={()=>setDialog({kind:'save'})}><PackagePlus/>Registrar ({confirmed.length})</Button>
    </div>
    {saved.length>0&&<p role="status" className="flex items-center gap-2 rounded-xl bg-[var(--app-success-soft)] p-3 text-sm text-[var(--app-success)]"><CheckCircle2 size={18}/>{saved.length} registrados en este lote. Descarga los resultados antes de retirarlos.</p>}
    <p className="text-xs text-[var(--app-muted)]">Las fotos se procesan en el navegador y no se envían al servidor. El lote permanece en esta pestaña hasta que lo cierres o recargues.</p>
    <AlertDialog open={dialog!==null} title={dialog?.kind==='save'?'Confirmar registro de POS':dialog?.kind==='retry'?'Volver a leer fotografía':dialog?.kind==='remove'?'Quitar fotografía':dialog?.kind==='leave'?'Salir del lote':'Vaciar lote'} description={dialog?.kind==='save'?`Se registrarán ${confirmed.length} dispositivos confirmados. Los pendientes, duplicados y no confirmados no se enviarán. El servidor impide duplicados al registrar.`:dialog?.kind==='retry'?`Se volverá a analizar ${dialogItem?.name??'la foto'} con su orientación actual. Se sustituirán los identificadores si la lectura termina; se conservarán las observaciones.`:dialog?.kind==='remove'?`Se quitará ${dialogItem?.name??'la fotografía'} de esta sesión. No se elimina ningún POS del inventario.`:dialog?.kind==='leave'?'Hay fotografías sin registrar. Si sales, se perderán los datos y fotografías de esta sesión. Los POS ya registrados se conservan.':'Se quitarán todas las fotografías y datos de esta sesión. Los POS ya registrados no se eliminan.'}
      tone={dialog?.kind==='save'?'info':'warning'} destructive={dialog?.kind==='clear'||dialog?.kind==='remove'||dialog?.kind==='leave'} confirmText={dialog?.kind==='save'?`Registrar ${confirmed.length} POS`:dialog?.kind==='retry'?'Repetir lectura':dialog?.kind==='remove'?'Quitar fotografía':dialog?.kind==='leave'?'Salir del lote':'Vaciar lote'}
      confirmDisabled={busy||(dialog?.kind==='save'&&!confirmed.length)}
      onCancel={()=>setDialog(null)} onConfirm={()=>{const action=dialog;setDialog(null);if(action?.kind==='save')void save();else if(action?.kind==='clear')clear();else if(action?.kind==='leave')router.push('/inventario/registrar');else if(action?.kind==='remove'&&action.id)remove(action.id);else if(action?.kind==='retry'&&action.id)void process([action.id]);}}>
      {dialog?.kind==='save'&&<ul className="max-h-36 space-y-1 overflow-auto rounded-lg border border-[var(--app-border)] p-3 text-sm">{confirmed.map(x=><li key={x.id} className="break-all font-mono">{x.data.serialNumber} · {x.data.model}</li>)}</ul>}
    </AlertDialog>
  </main>;
}
