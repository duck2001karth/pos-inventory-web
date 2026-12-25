import {Suspense} from 'react';
import {requireUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {parseLabelIds,qrPath} from '@/lib/services/qr-label';
import {labelSelect} from '@/lib/services/label-query';
import PrintControls from '@/components/labels/print-controls';
import PageLoading from '@/components/ui/page-loading';
import './print.css';
type Props={searchParams:Promise<{ids?:string;size?:string}>};
async function Content({searchParams}:Props){
  const user=await requireUser();if(user.role==='VIEWER')return <main className="p-6">Tu rol no permite imprimir etiquetas.</main>;
  const p=await searchParams,ids=parseLabelIds(typeof p.ids==='string'?p.ids:'');
  if(!ids)return <main className="p-6">Selecciona entre 1 y 60 POS para imprimir.</main>;
  const data=await prisma.device.findMany({where:{id:{in:ids}},select:labelSelect}),map=new Map(data.map(d=>[d.id,d])),rows=ids.flatMap(id=>map.has(id)?[map.get(id)!]:[]);
  const size=p.size==='50x30'?'50x30':'70x40';
  const labels=rows.map(d=>{try{return {...d,qr:qrPath(d.internalCode)}}catch{return {...d,qr:null}}});
  const invalid=labels.filter(d=>!d.qr);
  return <main className="qr-print-root space-y-4 p-4 sm:p-6"><header className="qr-print-controls flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">Vista previa de etiquetas QR</h1><p className="text-sm text-[var(--app-muted)]">{labels.length-invalid.length} etiquetas · {size.replace('x',' × ')} mm · Escala 100 %</p></div><PrintControls/></header>{(ids.length!==rows.length||invalid.length>0)&&<p role="alert" className="qr-print-controls app-feedback app-feedback-warning">Algunos POS ya no existen o su código interno no es válido. No se imprimirán. {invalid.map(d=>d.serialNumber??d.internalCode).join(', ')}</p>}<div className={'qr-print-sheet qr-size-'+size}>{labels.flatMap(d=>d.qr?[<article key={d.id} className="qr-label"><svg xmlns="http://www.w3.org/2000/svg" viewBox={'0 0 '+d.qr.width+' '+d.qr.height} role="img" aria-label={'QR '+d.internalCode} shapeRendering="crispEdges"><rect width={d.qr.width} height={d.qr.height} fill="white"/><path d={d.qr.path} fill="black"/></svg><div className="qr-label-text"><p className="qr-label-brand">POS Control</p><p className="qr-label-model">{d.model.brand} {d.model.model}</p><p className="qr-label-serial">{d.serialNumber?'S/N: '+d.serialNumber:'Sin S/N'}</p><p className="qr-label-code">{d.internalCode}</p></div></article>]:[])}</div><p className="qr-print-controls text-xs text-[var(--app-muted)]">El código QR contiene únicamente el código interno. Imprime al 100%, sin encabezados del navegador; comprueba el escaneo en una etiqueta de prueba.</p></main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading label="Generando etiquetas QR..."/>}><Content {...props}/></Suspense>;}
