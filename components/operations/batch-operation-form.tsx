'use client';
import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, Search, X, CheckCircle2, ListChecks, UserRound, PackageCheck } from 'lucide-react';
import AlertDialog from '@/components/ui/alert-dialog';
import Button from '@/components/ui/button';
import StatusBadge from '@/components/ui/status-badge';
import ScannerPos from '@/components/scanner/scanner-pos';
import { MAX_OPERATION, splitCodes, type DeviceSnapshot, type OperationMode } from '@/lib/services/stock-operations';

type Location={id:string;name:string;code:string};
type Issue={code:string;message:string};
const names={TRANSFER:'Transferir',ASSIGNMENT:'Asignar',RETURN:'Registrar devolución'} as const;

export default function BatchOperationForm({mode,locations,initial}: {mode:OperationMode;locations:Location[];initial?:DeviceSnapshot}) {
  const [source,setSource]=useState(initial?.currentLocationId??'');
  const [destination,setDestination]=useState('');
  const [recipient,setRecipient]=useState('');
  const [reference,setReference]=useState('');
  const [notes,setNotes]=useState('');
  const [returnStatus,setReturnStatus]=useState<'IN_STOCK'|'IN_REPAIR'>('IN_STOCK');
  const [q,setQ]=useState('');
  const [codes,setCodes]=useState('');
  const [rows,setRows]=useState<DeviceSnapshot[]>([]);
  const [selected,setSelected]=useState<DeviceSnapshot[]>(initial?[initial]:[]);
  const [issues,setIssues]=useState<Issue[]>([]);
  const [error,setError]=useState('');
  const [page,setPage]=useState(1);
  const [more,setMore]=useState(false);
  const [searched,setSearched]=useState(false);
  const [busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [receipt,setReceipt]=useState<{batchId:string;count:number}|null>(null);
  const lock=useRef(false);
  const codeRef=useRef<HTMLTextAreaElement>(null);
  const sourceRequired=mode!=='RETURN';
  const canSearch=!sourceRequired||!!source;
  const valid=selected.length>0&&(mode==='ASSIGNMENT'?!!recipient.trim():!!destination)&&(mode!=='RETURN'||returnStatus!=='IN_REPAIR'||!!notes.trim());
  const destinationLabel=locations.find(l=>l.id===destination)?.name??'';
  function add(items:DeviceSnapshot[]){
    const map=new Map(selected.map(d=>[d.id,d]));
    for(const d of items)map.set(d.id,d);
    if(map.size>MAX_OPERATION){setError('Máximo 100 POS por operación. Divide la selección en lotes.');return;}
    setSelected([...map.values()]);
  }
  function toggle(row:DeviceSnapshot){if(selected.some(d=>d.id===row.id))setSelected(selected.filter(d=>d.id!==row.id));else add([row]);}
  async function search(p=1){
    if(lock.current||!canSearch)return;
    lock.current=true;setBusy(true);setError('');setIssues([]);
    try{
      const params=new URLSearchParams({mode,q,sourceId:source,page:String(p)});
      const response=await fetch('/api/operaciones/dispositivos?'+params,{cache:'no-store'});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!Array.isArray(result.devices))throw Error(result.error??'No se pudo buscar.');
      setRows(result.devices);setMore(result.hasMore);setPage(p);setSearched(true);
    }catch(e){setError(e instanceof Error?e.message:'Error de conexión');}
    finally{lock.current=false;setBusy(false);}
  }
  async function lookup(raw:string){
    if(lock.current||!canSearch)return;
    const list=splitCodes(raw);
    if(!list.length)return;
    if(list.length>100||list.some(c=>c.length>100)){setError('Introduce hasta 100 códigos de máximo 100 caracteres.');return;}
    lock.current=true;setBusy(true);setError('');setIssues([]);
    try{
      const response=await fetch('/api/operaciones/dispositivos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,codes:list,...(source?{sourceId:source}:{})})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!Array.isArray(result.devices))throw Error(result.error??'No se pudo buscar los códigos.');
      add(result.devices);setIssues(result.issues??[]);setCodes('');
    }catch(e){setError(e instanceof Error?e.message:'Error de conexión');}
    finally{lock.current=false;setBusy(false);codeRef.current?.focus();}
  }
  async function save(){
    if(lock.current||!valid)return;
    lock.current=true;setBusy(true);setError('');setIssues([]);
    try{
      const response=await fetch('/api/operaciones/lote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        mode,devices:selected.map(d=>({id:d.id,expectedUpdatedAt:d.updatedAt,fromLocationId:d.currentLocationId})),
        ...(mode==='ASSIGNMENT'?{recipient}:{destinationId:destination}),reference,notes,...(mode==='RETURN'?{returnStatus}:{})
      })});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||result.success!==true){setIssues(result.issues??[]);throw Error(result.error??'No se pudo confirmar. Comprueba movimientos antes de reintentar.');}
      setReceipt({batchId:result.batchId,count:result.count});setConfirm(false);setSelected([]);setRows([]);setSearched(false);
    }catch(e){setError(e instanceof Error?e.message:'Error de conexión');}
    finally{lock.current=false;setBusy(false);}
  }
  function submit(e:FormEvent){e.preventDefault();if(valid&&!busy){setError('');setIssues([]);setConfirm(true);}}
  if(receipt)return <section className="app-panel space-y-4 p-6"><div className="flex items-center gap-3 text-[var(--app-success)]"><CheckCircle2 size={28}/><h2 className="text-xl font-bold">Operación registrada</h2></div><p>{receipt.count} POS procesados correctamente.</p><p className="break-all font-mono text-xs text-[var(--app-muted)]">{receipt.batchId}</p><div className="flex flex-wrap gap-2"><Link href={'/movimientos?q='+encodeURIComponent(receipt.batchId)} className="app-primary">Ver movimientos del lote</Link><Button variant="secondary" onClick={()=>{setReceipt(null);setReference('');setNotes('');setCodes('');}}>Nueva operación</Button></div></section>;
  return <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
    <section className="app-panel min-w-0 space-y-5 p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold"><ListChecks size={20} className="text-[var(--app-accent)]"/> Seleccionar dispositivos</h2>
      <label className="block text-sm font-semibold">{mode==='RETURN'?'Almacén de origen (opcional)':'Almacén de origen *'}<select className="app-field mt-1 w-full" value={source} disabled={busy||selected.length>0} onChange={e=>{setSource(e.target.value);setRows([]);setSearched(false);setMore(false);setPage(1);setDestination('');}}><option value="">{mode==='RETURN'?'Todos los almacenes':'Selecciona almacén'}</option>{locations.map(l=><option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}</select></label>
      {selected.length>0&&<p className="text-xs text-[var(--app-muted)]">Quita todos los POS seleccionados para cambiar el origen.</p>}
      <form onSubmit={e=>{e.preventDefault();void search();}} className="flex flex-wrap gap-2"><input className="app-field min-w-0 flex-1 basis-44" value={q} onChange={e=>setQ(e.target.value)} disabled={!canSearch||busy} maxLength={100} placeholder="S/N, IMEI, código o responsable" aria-label="Buscar dispositivos"/><Button type="submit" disabled={!canSearch||busy}><Search size={17}/> Buscar</Button></form>
      {canSearch&&<div className="space-y-2 rounded-xl border border-[var(--app-border)] p-3"><label className="block text-sm font-semibold">Escanear o pegar códigos<textarea ref={codeRef} className="app-field mt-1 w-full font-mono" rows={3} value={codes} disabled={busy} onChange={e=>setCodes(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!codes.includes('\n')){e.preventDefault();void lookup(codes);}}} placeholder="Un S/N, IMEI o código interno por línea"/></label><p className="text-xs text-[var(--app-muted)]">Lector USB: escanea y pulsa Enter. Para varios, pega desde Excel.</p><div className="grid gap-2 sm:grid-cols-2"><Button disabled={busy||!codes.trim()} onClick={()=>void lookup(codes)}>Agregar códigos</Button>{!busy&&<ScannerPos onScan={value=>void lookup(value)} label="identificador"/>}</div></div>}
      {error&&!confirm&&<p role="alert" className="app-feedback app-feedback-danger">{error}</p>}
      {!confirm&&issues.length>0&&<ul className="app-feedback app-feedback-warning max-h-48 space-y-1 overflow-auto">{issues.map((i,n)=><li key={n} className="break-words">{i.code}: {i.message}</li>)}</ul>}
      {searched&&<div className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Resultados · página {page}</h3>{rows.length>0&&<Button variant="secondary" disabled={busy} onClick={()=>add(rows)}>Seleccionar esta página</Button>}</div>
      {!rows.length&&<p className="text-sm text-[var(--app-muted)]">No se encontraron POS disponibles.</p>}
      <ul className="max-h-[55vh] divide-y divide-[var(--app-border)] overflow-y-auto">{rows.map(d=><li key={d.id}><label className="flex cursor-pointer items-start gap-3 py-3"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[var(--app-accent)]" checked={selected.some(x=>x.id===d.id)} onChange={()=>toggle(d)} disabled={busy}/><div className="min-w-0 flex-1"><p className="break-all text-sm font-semibold">{d.serialNumber??d.internalCode}</p><p className="text-xs text-[var(--app-muted)]">{d.model} · {d.location}</p>{d.assignedTo&&<p className="break-words text-xs">Responsable: {d.assignedTo}</p>}<p className="break-all font-mono text-xs text-[var(--app-muted)]">{d.internalCode}</p></div><StatusBadge status={d.status}/></label></li>)}</ul>
      <div className="flex justify-between gap-2"><Button variant="secondary" disabled={busy||page===1} onClick={()=>void search(page-1)}>Anterior</Button><Button variant="secondary" disabled={busy||!more} onClick={()=>void search(page+1)}>Siguiente</Button></div></div>}
    </section>
    <form onSubmit={submit} className="app-panel min-w-0 space-y-4 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Lote seleccionado</h2><span className="rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-sm font-bold text-[var(--app-accent)]">{selected.length} / 100</span></div>
      {selected.length===0?<p className="rounded-xl bg-[var(--app-inset)] p-4 text-sm text-[var(--app-muted)]">Agrega equipos desde el buscador o el lector.</p>:<><ul className="max-h-64 divide-y divide-[var(--app-border)] overflow-auto">{selected.map(d=><li key={d.id} className="flex items-center gap-2 py-2"><div className="min-w-0 flex-1"><p className="break-all text-sm font-semibold">{d.serialNumber??d.internalCode}</p><p className="text-xs text-[var(--app-muted)]">{d.location}{d.assignedTo?' · '+d.assignedTo:''}</p></div><button type="button" disabled={busy} title="Quitar POS" aria-label={'Quitar '+(d.serialNumber??d.internalCode)} className="app-icon-button shrink-0" onClick={()=>setSelected(selected.filter(x=>x.id!==d.id))}><X size={17}/></button></li>)}</ul><Button variant="secondary" disabled={busy} onClick={()=>setSelected([])}>Vaciar selección</Button></>}
      {mode==='ASSIGNMENT'?<label className="block text-sm font-semibold">Comercio o responsable *<input className="app-field mt-1 w-full" value={recipient} onChange={e=>setRecipient(e.target.value)} maxLength={200} required placeholder="Nombre del comercio o persona"/></label>:<label className="block text-sm font-semibold">Almacén de destino *<select className="app-field mt-1 w-full" value={destination} onChange={e=>setDestination(e.target.value)} required><option value="">Selecciona destino</option>{locations.filter(l=>mode!=='TRANSFER'||l.id!==source).map(l=><option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}</select></label>}
      {mode==='RETURN'&&<label className="block text-sm font-semibold">Condición de retorno<select className="app-field mt-1 w-full" value={returnStatus} onChange={e=>setReturnStatus(e.target.value as typeof returnStatus)}><option value="IN_STOCK">Disponible en almacén</option><option value="IN_REPAIR">Requiere reparación</option></select></label>}
      <label className="block text-sm font-semibold">Referencia / acta<input className="app-field mt-1 w-full" value={reference} onChange={e=>setReference(e.target.value)} maxLength={100} placeholder="Ej. ACT-001"/></label>
      <label className="block text-sm font-semibold">Observaciones {mode==='RETURN'&&returnStatus==='IN_REPAIR'?'*':''}<textarea className="app-field mt-1 w-full" rows={3} value={notes} maxLength={1000} onChange={e=>setNotes(e.target.value)} required={mode==='RETURN'&&returnStatus==='IN_REPAIR'}/></label>
      <p className="text-xs text-[var(--app-muted)]">Si un POS cambió desde que lo seleccionaste, se cancela el lote completo.</p>
      <Button type="submit" className="w-full" disabled={!valid||busy}>{mode==='TRANSFER'?<ArrowLeftRight size={18}/>:mode==='ASSIGNMENT'?<UserRound size={18}/>:<PackageCheck size={18}/>} {names[mode]} {selected.length} POS</Button>
      <AlertDialog open={confirm} title={'¿'+names[mode]+' '+selected.length+' POS?'} description={mode==='ASSIGNMENT'?'Responsable: '+recipient+'\nEl estado cambiará a Asignado.':'Destino: '+destinationLabel+'\n'+(mode==='RETURN'?'Estado final: '+(returnStatus==='IN_STOCK'?'En almacén':'En reparación'):'Se registrará una transferencia por equipo.')} confirmText="Confirmar lote" tone="info" loading={busy} error={error} onCancel={()=>setConfirm(false)} onConfirm={()=>void save()}>
        {issues.length>0&&<ul className="app-feedback app-feedback-warning max-h-48 space-y-1 overflow-auto">{issues.map((i,n)=><li key={n} className="break-words">{i.code}: {i.message}</li>)}</ul>}
      </AlertDialog>
    </form>
  </div>;
}
