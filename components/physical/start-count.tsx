'use client';
import {useState,useRef} from 'react';
import {useRouter} from 'next/navigation';
import AlertDialog from '@/components/ui/alert-dialog';
import Button from '@/components/ui/button';
import {ClipboardCheck} from 'lucide-react';
export default function StartCount({locations}:{locations:{id:string;name:string;code:string}[]}){
  const [location,setLocation]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const router=useRouter(),lock=useRef(false);
  async function start(){
    if(lock.current||!location)return;lock.current=true;setBusy(true);setError('');
    try{const r=await fetch('/api/inventario-fisico',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({locationId:location})});const d=await r.json().catch(()=>({}));if(!r.ok||d.success!==true)throw Error(d.error??'No se pudo iniciar el conteo');setConfirm(false);router.push('/inventario-fisico/'+encodeURIComponent(d.id));router.refresh();}
    catch(e){setError(e instanceof Error?e.message:'Error de conexión');}finally{lock.current=false;setBusy(false);}
  }
  return <section className="app-panel space-y-4 p-5"><h2 className="text-lg font-bold">Nuevo conteo físico</h2><p className="text-sm text-[var(--app-muted)]">Se guarda una foto inicial de los POS con estado En almacén. Puedes continuar un conteo abierto más tarde.</p><div className="flex flex-wrap gap-2"><select aria-label="Almacén del conteo" className="app-field min-w-0 flex-1 basis-48" value={location} disabled={busy} onChange={e=>setLocation(e.target.value)}><option value="">Selecciona almacén</option>{locations.map(l=><option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}</select><Button disabled={!location||busy} onClick={()=>{setError('');setConfirm(true);}}><ClipboardCheck size={17}/> Iniciar conteo</Button></div><AlertDialog open={confirm} title="¿Iniciar conteo físico?" description={'Almacén: '+(locations.find(l=>l.id===location)?.name??'')+'\nSe utilizará el stock disponible como referencia. Si existe un conteo abierto para ese almacén, se continuará ese registro.'} tone="info" confirmText="Iniciar" loading={busy} error={error} onCancel={()=>setConfirm(false)} onConfirm={()=>void start()}/></section>;
}
