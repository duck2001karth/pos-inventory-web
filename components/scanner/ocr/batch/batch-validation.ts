import { isValidImei, type SunmiLabelData } from '@/lib/utils/parse-sunmi-label';
import { getFingerprint, type BatchItem } from './batch-types';

export function normalizeSunmiModel(value: string) {
  const text = value.toUpperCase();
  if (text.includes('V2S') || text.includes('T5940')) return 'V2s / T5940';
  if (text.includes('V2 PRO') || text.includes('T5921')) return 'V2 PRO / T5921';
  return '';
}

// Never truncate an OCR identifier or silently turn an invalid value into a valid one.
export function normalizeData(input: SunmiLabelData): SunmiLabelData {
  return {...input, brand:'SUNMI', model:normalizeSunmiModel(input.model||''),
    serialNumber:(input.serialNumber||'').trim().toUpperCase(),
    imei:(input.imei||'').trim(), imei2:(input.imei2||'').trim()};
}
export type FieldErrors = Partial<Record<'model'|'serialNumber'|'imei'|'imei2'|'notes',string>>;
export function batchFieldErrors(item: BatchItem): FieldErrors {
  const { model, serialNumber, imei, imei2 } = item.data;
  const errors:FieldErrors = {};
  if (model !== 'V2s / T5940' && model !== 'V2 PRO / T5921') errors.model='Selecciona el modelo SUNMI.';
  if (!/^[A-Z0-9-]{6,100}$/.test(serialNumber)) errors.serialNumber='Ingresa el S/N completo (6–100 caracteres alfanuméricos o guiones).';
  if (!/^\d{15}$/.test(imei)) errors.imei='Ingresa los 15 dígitos impresos en la etiqueta.';
  else if (!isValidImei(imei)) errors.imei='El IMEI leído tiene 15 dígitos, pero no supera Luhn. Compara todos los dígitos con la foto.';
  if (model === 'V2s / T5940' && !imei2) errors.imei2='El segundo IMEI es obligatorio para V2s.';
  else if (imei2 && !/^\d{15}$/.test(imei2)) errors.imei2='Ingresa los 15 dígitos impresos en la etiqueta.';
  else if (imei2 && !isValidImei(imei2)) errors.imei2='El IMEI 2 leído no supera Luhn. Compara todos los dígitos con la foto.';
  else if (imei2 && imei === imei2) errors.imei2='No puede ser igual al IMEI 1.';
  if (item.notes.length > 1000) errors.notes='Las observaciones admiten máximo 1000 caracteres.';
  return errors;
}
export function validateBatchItem(item: BatchItem): string | null {
  return Object.values(batchFieldErrors(item))[0] ?? null;
}
export function serialWarning(value:string):string|null {
  if (!value || !/^[A-Z0-9-]{6,100}$/.test(value)) return null;
  if (value.length!==12 && value.length!==13) return `S/N de ${value.length} caracteres. Se han observado series de 12 y 13 caracteres; verifica la etiqueta, no lo recortes ni completes.`;
  if (value.includes('-')) return 'El S/N contiene un guion; comprueba que esté impreso en la etiqueta.';
  return null;
}
/** Checks even partially corrected/error rows; ignores empty values, never ignores saved rows. */
export function findLocalCollision(item: BatchItem, all: BatchItem[]): string | null {
  const ids = [item.data.imei, item.data.imei2].filter(v=>/^\d{15}$/.test(v));
  for (const other of all) {
    if (other.id === item.id) continue;
    if (item.data.serialNumber && item.data.serialNumber===other.data.serialNumber) return `S/N repetido en ${other.name}`;
    for(const field of ['imei','imei2'] as const) {
      if(ids.includes(other.data[field])) return `IMEI repetido en ${other.name} (${field==='imei'?'IMEI 1':'IMEI 2'})`;
    }
  }
  return null;
}
export function needsDatabaseCheck(item:BatchItem):boolean {
  return item.status!=='ready'||item.fingerprint!==getFingerprint(item);
}
export function isConfirmed(item:BatchItem,all:BatchItem[]):boolean {
  return !needsDatabaseCheck(item)&&item.reviewed&&!validateBatchItem(item)&&!findLocalCollision(item,all);
}
export function hasAttention(item:BatchItem,all:BatchItem[]):boolean {
  return ['error','duplicate','invalid'].includes(item.status) || (['review','ready'].includes(item.status)&&Boolean(validateBatchItem(item)||findLocalCollision(item,all)));
}
export async function verifyInDatabase(item: BatchItem, signal?: AbortSignal): Promise<{ duplicate: boolean; message: string }> {
  const params = new URLSearchParams({ serial: item.data.serialNumber, imei: item.data.imei });
  if (item.data.imei2) params.set('imei2', item.data.imei2);
  const response = await fetch(`/api/devices?${params}`, {credentials:'same-origin',cache:'no-store',signal});
  let body: { exists?: boolean; error?: string; device?: { internalCode?: string; serialNumber?:string; imei?:string; imei2?:string } };
  try { body = await response.json(); } catch { throw new Error('El inventario no devolvió una respuesta válida.'); }
  if (!response.ok) throw new Error(body.error || 'No se pudo comprobar el inventario.');
  if(typeof body.exists!=='boolean')throw new Error('No se recibió confirmación del inventario. Reintenta la comprobación.');
  if(!body.exists)return {duplicate:false,message:'Identificadores disponibles. Compara la etiqueta y confirma.'};
  const fields:string[]=[];
  if(body.device?.serialNumber===item.data.serialNumber)fields.push('S/N');
  const existing=[body.device?.imei,body.device?.imei2];
  if(existing.includes(item.data.imei))fields.push('IMEI 1');
  if(item.data.imei2&&existing.includes(item.data.imei2))fields.push('IMEI 2');
  return {duplicate:true,message:`${fields.length?fields.join(' e ')+' ya registrado(s)':'Identificador ya registrado'}: ${body.device?.internalCode??'dispositivo existente'}`};
}
