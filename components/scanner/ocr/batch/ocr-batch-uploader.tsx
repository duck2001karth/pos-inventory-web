'use client';
import { useRef, useState, type ChangeEvent } from 'react';
import { Camera, Images, UploadCloud } from 'lucide-react';
import Button from '@/components/ui/button';
export default function OcrBatchUploader({disabled,onFiles}:{disabled:boolean;onFiles:(files:File[])=>void}){
  const gallery=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null);
  const [drag,setDrag]=useState(false);
  function select(event:ChangeEvent<HTMLInputElement>){if(event.target.files?.length)onFiles(Array.from(event.target.files));event.target.value='';}
  return <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4 ${drag?'border-[var(--app-accent)] bg-[var(--app-accent-soft)]':'border-[var(--app-border)] bg-[var(--app-hover)]'}`}
    onDragOver={e=>{e.preventDefault();if(!disabled)setDrag(true);}}
    onDragLeave={()=>setDrag(false)}
    onDrop={e=>{e.preventDefault();setDrag(false);if(!disabled)onFiles(Array.from(e.dataTransfer.files));}}>
    <div className="flex min-w-0 items-center gap-3"><span className="rounded-xl bg-[var(--app-accent-soft)] p-3 text-[var(--app-accent)]"><UploadCloud size={24}/></span><div><p className="text-sm font-semibold">Arrastra las etiquetas aquí</p><p className="mt-1 text-xs text-[var(--app-muted)]">Una foto por POS · hasta 12 MB por archivo</p></div></div>
    <input ref={gallery} className="sr-only" type="file" accept="image/*" multiple disabled={disabled} onChange={select} aria-label="Elegir fotografías"/>
    <input ref={camera} className="sr-only" type="file" accept="image/*" capture="environment" disabled={disabled} onChange={select} aria-label="Tomar fotografía"/>
    <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={disabled} onClick={()=>gallery.current?.click()}><Images/>Elegir fotos</Button><Button variant="secondary" disabled={disabled} onClick={()=>camera.current?.click()}><Camera/>Tomar foto</Button></div>
  </div>;
}
