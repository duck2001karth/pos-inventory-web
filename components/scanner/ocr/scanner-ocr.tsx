'use client';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, LoaderCircle, ScanText } from 'lucide-react';
import type { SunmiLabelData } from '@/lib/utils/parse-sunmi-label';
import OcrCapture from './ocr-capture';
import OcrConfirmModal from './ocr-confirm-modal';
import { recognizeSunmiLabel } from './recognize-label';
import type { OcrIssues } from './ocr-read-status';

const empty:SunmiLabelData={imei:'',imei2:'',serialNumber:'',brand:'',model:'',meid:''};
export default function ScannerOcr({onExtract}:{onExtract:(data:SunmiLabelData)=>void}) {
  const busy=useRef(false);const mounted=useRef(true);const urlRef=useRef('');
  const [loading,setLoading]=useState(false);const [progress,setProgress]=useState(0);const [status,setStatus]=useState('');
  const [error,setError]=useState('');const [success,setSuccess]=useState('');const [imageUrl,setImageUrl]=useState('');
  const [data,setData]=useState<SunmiLabelData>(empty);const [issues,setIssues]=useState<OcrIssues>({});const [modal,setModal]=useState(false);
  const [raw,setRaw]=useState('');const [showRaw,setShowRaw]=useState(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(urlRef.current)URL.revokeObjectURL(urlRef.current);};},[]);
  async function process(file:File){if(busy.current)return;busy.current=true;setLoading(true);setError('');setSuccess('');setProgress(0);setShowRaw(false);
    try{if(!file.type.startsWith('image/'))throw new Error('Selecciona una fotografía válida.');if(file.size>12*1024*1024)throw new Error('La fotografía supera 12 MB.');
      const result=await recognizeSunmiLabel(file,(value,message)=>{if(mounted.current){setProgress(value);setStatus(message);}});
      if(!mounted.current)return;const nextUrl=URL.createObjectURL(file);if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current=nextUrl;setImageUrl(nextUrl);setData(result.data);setIssues(result.issues);setRaw(result.rawText);setModal(true);
    }catch(e){if(mounted.current)setError(e instanceof Error?e.message:'No se pudo interpretar la etiqueta.');}finally{busy.current=false;if(mounted.current)setLoading(false);}}
  return (
    <section className="app-ocr-panel space-y-4 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent-soft)] text-[var(--app-accent)]">
          <ScanText size={22} aria-hidden="true"/>
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold">Reconocimiento SUNMI</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--app-muted)]">Captura la etiqueta completa; dos lecturas ayudan a detectar discrepancias.</p>
        </div>
      </div>
      <OcrCapture disabled={loading} onImage={file => void process(file)}/>
      {loading && (
        <div role="status" className="space-y-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3 text-sm">
          <p className="flex items-center gap-2"><LoaderCircle size={18} className="animate-spin text-[var(--app-accent)]"/>{status}</p>
          <div role="progressbar" aria-label="Progreso OCR" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-[var(--app-hover)]">
            <div className="h-full rounded-full bg-[var(--app-accent)]" style={{width: `${progress}%`}}/>
          </div>
          <p className="text-xs tabular-nums text-[var(--app-muted)]">{progress}%</p>
        </div>
      )}
      {error && <p role="alert" className="app-feedback app-feedback-danger flex items-start gap-2"><AlertTriangle size={18}/><span className="min-w-0 break-words">{error}</span></p>}
      {success && <p role="status" className="app-feedback app-feedback-success flex items-start gap-2"><CheckCircle2 size={18}/><span className="min-w-0 break-words">{success}</span></p>}
      {raw && (
        <div>
          <button type="button" aria-expanded={showRaw} onClick={() => setShowRaw(value => !value)} className="text-sm font-semibold text-[var(--app-accent)] underline">{showRaw ? 'Ocultar lecturas' : 'Ver lecturas OCR'}</button>
          {showRaw && <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3 text-xs">{raw}</pre>}
        </div>
      )}
      <p className="text-xs leading-relaxed text-[var(--app-muted)]">La foto se procesa en el navegador. Confirma siempre los identificadores antes del registro.</p>
      <OcrConfirmModal open={modal} initialData={data} imageUrl={imageUrl} issues={issues} onCancel={() => setModal(false)} onConfirm={confirmed => {onExtract(confirmed);setModal(false);setSuccess('Datos revisados. La comprobación de duplicados ocurre en el formulario.');}}/>
    </section>
  );
}
