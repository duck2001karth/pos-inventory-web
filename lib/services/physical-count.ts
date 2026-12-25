import { z } from 'zod';
import { codeIndex, codeList, deviceSnapshotSchema, idSchema, normalizeCode, type DeviceSnapshot } from './stock-operations';

export const expectedSchema=z.array(deviceSnapshotSchema);
export const readingSchema=z.object({
  key:z.string(),code:z.string(),kind:z.enum(['MATCHED','EXTRA','UNKNOWN','AMBIGUOUS']),
  device:deviceSnapshotSchema.nullable(),detail:z.string(),actor:z.string(),actorId:z.string().optional(),at:z.iso.datetime(),
});
export type Reading=z.infer<typeof readingSchema>;
export const readingsSchema=z.array(readingSchema);
export const changeSchema=z.object({kind:z.enum(['ADDED','REMOVED','EDITED']),device:deviceSnapshotSchema});
export type StockChange=z.infer<typeof changeSchema>;
export const changesSchema=z.array(changeSchema);
export const countStartInput=z.object({locationId:idSchema}).strict();
export const countActionInput=z.discriminatedUnion('action',[
  z.object({action:z.literal('scan'),revision:z.number().int().nonnegative(),codes:codeList}).strict(),
  z.object({action:z.literal('remove'),revision:z.number().int().nonnegative(),key:z.string().max(220)}).strict(),
  z.object({action:z.literal('close'),revision:z.number().int().nonnegative(),notes:z.string().trim().max(1000).optional()}).strict(),
  z.object({action:z.literal('cancel'),revision:z.number().int().nonnegative(),notes:z.string().trim().min(5).max(1000)}).strict(),
]);

export function reconcileReadings(expected:DeviceSnapshot[],liveMatches:DeviceSnapshot[],existing:Reading[],codes:string[],actor:string,at:string,actorId?:string){
  const expectedIds=new Set(expected.map(r=>r.id));
  // Match the original snapshot as well as current inventory. If the same
  // identifier now belongs to a different device, flag it rather than guess.
  const oldIndex=codeIndex(expected),liveIndex=codeIndex(liveMatches);
  const readings=[...existing],keys=new Set(existing.map(r=>r.key)),seenCodes=new Set(existing.map(r=>normalizeCode(r.code)));
  const results:{code:string;message:string;kind:Reading['kind']|'DUPLICATE'}[]=[];
  for(const raw of codes){
    const code=normalizeCode(raw);
    const matches=new Map([...(oldIndex.get(code)??[]),...(liveIndex.get(code)??[])]);
    const row=matches.size===1?[...matches.values()][0]:null;
    let kind:Reading['kind'],detail:string,key:string;
    if(matches.size>1){kind='AMBIGUOUS';key='code:'+code;detail='Coincide con varios equipos. Revisa los identificadores.';}
    else if(!row){kind='UNKNOWN';key='code:'+code;detail='No se encontró en la foto inicial ni en el sistema.';}
    else{
      key='device:'+row.id;
      kind=expectedIds.has(row.id)?'MATCHED':'EXTRA';
      detail=kind==='MATCHED'?'Coincide con la foto inicial.':'No estaba previsto al iniciar: '+row.location+' · '+row.status+'.';
    }
    if(keys.has(key)||seenCodes.has(code)){results.push({code,kind:'DUPLICATE',message:'Ya contabilizado; no aumenta el total.'});continue;}
    keys.add(key);seenCodes.add(code);readings.push({key,code,kind,device:row,detail,actor,at,...(actorId?{actorId}:{})});
    results.push({code,kind,message:detail});
  }
  return {readings,results};
}
export function countSummary(expected:DeviceSnapshot[],readings:Reading[]){
  const matched=new Set(readings.filter(r=>r.kind==='MATCHED'&&r.device).map(r=>r.device!.id));
  const missing=expected.filter(d=>!matched.has(d.id));
  return {expected:expected.length,verified:expected.length-missing.length,missing:missing.length,
    extra:readings.filter(r=>r.kind==='EXTRA').length,unknown:readings.filter(r=>r.kind==='UNKNOWN').length,
    ambiguous:readings.filter(r=>r.kind==='AMBIGUOUS').length,missingRows:missing};
}
export function stockChanges(expected:DeviceSnapshot[],current:DeviceSnapshot[]):StockChange[]{
  const old=new Map(expected.map(d=>[d.id,d])),now=new Map(current.map(d=>[d.id,d]));
  const result:StockChange[]=[];
  for(const d of expected){
    const after=now.get(d.id);
    if(!after)result.push({kind:'REMOVED',device:d});
    else if(after.updatedAt!==d.updatedAt)result.push({kind:'EDITED',device:after});
  }
  for(const d of current)if(!old.has(d.id))result.push({kind:'ADDED',device:d});
  return result;
}
