import type {BatchItem} from './batch-types';
import {findLocalCollision,isConfirmed} from './batch-validation';
export function csvCell(value:unknown):string {
  let raw=String(value??'');
  // Neutralize spreadsheet formula injection from filenames, OCR text and notes.
  if(/^[\s\uFEFF]*[=+\-@]/.test(raw)||/^[\t\r\n]/.test(raw))raw="'"+raw;
  return '"'+raw.replace(/"/g,'""')+'"';
}
export function batchCsv(items:BatchItem[]):string{
  const rows=[['Foto','Modelo','S/N','IMEI 1','IMEI 2','Estado','Resultado','Código interno','Observaciones']];
  const states={pending:'Pendiente',processing:'Procesando',review:'Por comprobar',checking:'Comprobando',ready:'Por confirmar',duplicate:'Duplicado',invalid:'Inválido',error:'Error',saving:'Guardando',saved:'Registrado'};
  for(const x of items)rows.push([x.name,x.data.model,x.data.serialNumber,x.data.imei,x.data.imei2,x.status==='saved'?'Registrado':isConfirmed(x,items)?'Confirmado':findLocalCollision(x,items)?'Duplicado en lote':states[x.status],(x.status==='saved'?null:findLocalCollision(x,items))||x.message,x.internalCode||'',x.notes]);
  return '\uFEFF'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n');
}
export function exportBatchCsv(items:BatchItem[]){
  const url=URL.createObjectURL(new Blob([batchCsv(items)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='resultado-ocr-'+new Date().toISOString().slice(0,10)+'.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
