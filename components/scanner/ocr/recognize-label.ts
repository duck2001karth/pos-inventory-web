import { isValidImei, parseSunmiLabel, type SunmiLabelData } from '@/lib/utils/parse-sunmi-label';
import { preprocessOcrImage } from './image-preprocess';
import type { OcrField, OcrIssues } from './ocr-read-status';

export type OcrResult = {
  data: SunmiLabelData;
  rawText: string;
  passes: number;
  issues: OcrIssues;
  candidates: Partial<Record<OcrField, string[]>>;
};

type Progress = (value: number, status: string) => void;

// Two/three OCR passes are independent observations, not proof of accuracy.
// Prefer an agreed reading. If no consensus exists, require manual confirmation.
function choose(field: OcrField, values: string[], issues: OcrIssues): string {
  const nonEmpty = values.filter(Boolean);
  if (!nonEmpty.length) return '';
  const counts = new Map<string, number>();
  for (const value of nonEmpty) counts.set(value, (counts.get(value) ?? 0) + 1);
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 1) {
    if (nonEmpty.length < values.length) issues[field] = 'El dato no apareció en todas las lecturas; verifica la fotografía.';
    return ranked[0][0];
  }
  if (field === 'imei' || field === 'imei2') {
    const valid = ranked.filter(([value]) => isValidImei(value));
    if (valid.length === 1) {
      issues[field] = 'Lecturas distintas: se recuperó el único IMEI con Luhn válido. Compara la foto.';
      return valid[0][0];
    }
    if (valid.length > 1 && valid[0][1] > valid[1][1]) {
      issues[field] = 'Hay otros IMEI válidos detectados; confirma cuál aparece en la etiqueta.';
      return valid[0][0];
    }
  } else if (ranked[0][1] > ranked[1][1]) {
    issues[field] = 'Hay otras lecturas distintas; compara el dato con la foto.';
    return ranked[0][0];
  } else if (field === 'serialNumber') {
    const typical = ranked.filter(([value]) => /^V\d[A-Z0-9]{10,11}$/.test(value));
    if (typical.length === 1) {
      issues[field] = 'Se recuperó la lectura con formato SUNMI habitual. Compara la etiqueta.';
      return typical[0][0];
    }
  }
  issues[field] = 'Lecturas distintas. Selecciona la lectura correcta o corrígela desde la foto.';
  return '';
}

function combine(readings: SunmiLabelData[]): Pick<OcrResult, 'data' | 'issues' | 'candidates'> {
  const issues: OcrIssues = {};
  const values = (field: OcrField) => readings.map(item => item[field]);
  const data: SunmiLabelData = {
    imei: choose('imei', values('imei'), issues),
    imei2: choose('imei2', values('imei2'), issues),
    serialNumber: choose('serialNumber', values('serialNumber'), issues),
    model: choose('model', values('model'), issues),
    brand: readings.find(r => r.brand)?.brand ?? 'SUNMI',
    meid: readings.find(r => r.meid)?.meid ?? '',
  };
  const candidates: OcrResult['candidates'] = {};
  for (const field of ['serialNumber', 'imei', 'imei2', 'model'] as const) {
    candidates[field] = [...new Set(values(field).filter(Boolean))];
  }
  return { data, issues, candidates };
}
function needExtraPass(result: {data: SunmiLabelData;issues: OcrIssues}) {
  const {data, issues} = result;
  if (Object.values(issues).some(Boolean)) return true;
  const v2s = /T5940|V2S/i.test(data.model);
  return !data.model || !data.serialNumber || !isValidImei(data.imei) || (v2s && !isValidImei(data.imei2));
}

// A single worker is reused sequentially throughout a batch. A failed worker is discarded.
export function createSunmiRecognizer() {
  let worker: Awaited<ReturnType<typeof import('tesseract.js').createWorker>> | undefined;
  let pass = 1;
  let progress: Progress | undefined;
  let running = false;
  async function close() {
    const active=worker;
    worker=undefined;
    if(active) await active.terminate().catch(()=>{});
  }
  async function recognize(file: File, onProgress?: Progress, rotation=0): Promise<OcrResult> {
    if(running) throw new Error('El motor OCR está ocupado.');
    running=true;progress=onProgress;pass=1;
    try {
      progress?.(5,'Preparando fotografía...');
      const {full,enhanced}=await preprocessOcrImage(file,rotation);
      const {createWorker,PSM}=await import('tesseract.js');
      if(!worker){
        progress?.(15,'Iniciando motor OCR...');
        worker=await createWorker('eng',1,{logger(message){
          if(message.status!=='recognizing text')return;
          const base=pass===1?20:pass===2?55:83;
          progress?.(base+Math.round((message.progress??0)*(pass===3?13:30)),`Lectura OCR ${pass}...`);
        }});
      }
      await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT,preserve_interword_spaces:'1'});
      const firstText=(await worker.recognize(full)).data.text??'';
      pass=2;
      const secondText=(await worker.recognize(enhanced)).data.text??'';
      const readings=[parseSunmiLabel(firstText),parseSunmiLabel(secondText)];
      let analysis=combine(readings),extraText='';
      if(needExtraPass(analysis)){
        pass=3;progress?.(82,'Lectura adicional de recuperación...');
        await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_BLOCK});
        extraText=(await worker.recognize(enhanced)).data.text??'';
        readings.push(parseSunmiLabel(extraText));analysis=combine(readings);
      }
      progress?.(100,'Reconocimiento finalizado.');
      const texts=[`=== LECTURA 1 ORIGINAL ===
${firstText}`,`=== LECTURA 2 MEJORADA ===
${secondText}`];
      if(readings.length===3)texts.push(`=== LECTURA 3 RECUPERACIÓN ===
${extraText}`);
      return {...analysis,passes:readings.length,rawText:texts.join('\n\n')};
    }catch(error){await close();throw error;}
    finally{running=false;progress=undefined;}
  }
  return {recognize,close};
}

export async function recognizeSunmiLabel(file:File,onProgress?:Progress):Promise<OcrResult>{
  const recognizer=createSunmiRecognizer();
  try{return await recognizer.recognize(file,onProgress);}
  finally{await recognizer.close();}
}
