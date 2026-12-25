import { NextResponse } from 'next/server';
import { getCurrentUser, canMoveDevices, isSameOrigin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { countActionInput, countSummary, expectedSchema, readingsSchema, reconcileReadings, stockChanges } from '@/lib/services/physical-count';
import { exactIdentifierWhere, snapshot, stockSelect } from '@/lib/services/stock-operation-query';
import { inventoryOperationError } from '@/lib/services/device-operations';
const json=(data:object,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
  if(!isSameOrigin(request))return json({error:'Origen no autorizado'},403);
  const user=await getCurrentUser();if(!user)return json({error:'No autenticado'},401);
  if(!canMoveDevices(user.role))return json({error:'Sin permisos para modificar el conteo'},403);
  const {id}=await params;
  const parsed=countActionInput.safeParse(await request.json().catch(()=>null));if(!parsed.success)return json({error:parsed.error.issues[0]?.message??'Datos inválidos'},400);
  const input=parsed.data;
  try{
    const result=await prisma.$transaction(async tx=>{
      const record=await tx.physicalCount.findUnique({where:{id}});
      if(!record)return {kind:'missing' as const};
      if(record.status!=='OPEN'||record.revision!==input.revision)return {kind:'conflict' as const};
      const expected=expectedSchema.parse(record.expected);
      let readings=readingsSchema.parse(record.readings);
      let results:ReturnType<typeof reconcileReadings>['results']=[];
      if(input.action==='scan'){
        const live=(await tx.device.findMany({where:exactIdentifierWhere(input.codes),select:stockSelect})).map(snapshot);
        const reconciliation=reconcileReadings(expected,live,readings,input.codes,user.name,new Date().toISOString(),user.id);
        readings=reconciliation.readings;results=reconciliation.results;
      }
      const removed=input.action==='remove'?readings.find(r=>r.key===input.key):undefined;
      if(input.action==='remove')readings=readings.filter(r=>r.key!==input.key);
      const summary=countSummary(expected,readings);
      const ending=input.action==='close'||input.action==='cancel';
      const changes=input.action==='close'?stockChanges(expected,(await tx.device.findMany({where:{status:'IN_STOCK',currentLocationId:record.locationId},select:stockSelect})).map(snapshot)):null;
      const updated=await tx.physicalCount.updateMany({where:{id,status:'OPEN',revision:input.revision},data:{
        readings,verifiedCount:summary.verified,exceptionCount:summary.extra+summary.unknown+summary.ambiguous,revision:{increment:1},
        ...(ending?{openKey:null,status:input.action==='close'?'CLOSED':'CANCELLED',closedAt:new Date(),closedById:user.id,closedByName:user.name,closingNotes:input.notes||null,...(changes?{changes}:{})}:{}),
      }});
      if(updated.count!==1)throw Object.assign(new Error('Concurrent count'),{code:'P2034'});
      if(ending||input.action==='remove'||input.action==='scan')await tx.auditLog.create({data:{action:'UPDATE',entityType:'PhysicalCount',entityId:id,actorId:user.id,details:{
        action:input.action,...(input.action==='remove'?{removedKey:input.key,removedReading:removed??null}:input.action==='scan'?{readings:results,verified:summary.verified,exceptionCount:summary.extra+summary.unknown+summary.ambiguous}:{notes:input.notes||null,expected:summary.expected,verified:summary.verified,missing:summary.missing,extra:summary.extra,unknown:summary.unknown,ambiguous:summary.ambiguous,stockChanges:changes?.length??0}),
      }}});
      return {kind:'ok' as const,readings,revision:record.revision+1,results,ended:ending};
    },{isolationLevel:'Serializable',timeout:25000,maxWait:5000});
    if(result.kind==='missing')return json({error:'Conteo no encontrado'},404);
    if(result.kind==='conflict')return json({error:'El conteo cambió o ya está cerrado. Actualiza la página antes de continuar.'},409);
    return json({success:true,...result});
  }catch(e){console.error('Error actualizando conteo',e);const issue=inventoryOperationError(e);return json({error:issue.message},issue.status);}
}
