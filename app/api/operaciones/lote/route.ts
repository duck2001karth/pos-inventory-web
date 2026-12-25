import {randomUUID} from 'node:crypto';
import { NextResponse } from 'next/server';
import { getCurrentUser, canMoveDevices, isSameOrigin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { operationInput, operationIssue } from '@/lib/services/stock-operations';
import { snapshot, stockSelect } from '@/lib/services/stock-operation-query';
import { inventoryOperationError } from '@/lib/services/device-operations';
import type { Prisma, DeviceStatus } from '@/app/generated/prisma/client';
const json=(data:object,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request:Request) {
  if(!isSameOrigin(request))return json({error:'Origen no autorizado'},403);
  const user=await getCurrentUser();if(!user)return json({error:'No autenticado'},401);
  if(!canMoveDevices(user.role))return json({error:'Sin permisos para registrar operaciones'},403);
  const parsed=operationInput.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return json({error:parsed.error.issues[0]?.message??'Datos inválidos'},400);
  const input=parsed.data;
  try{
    const result=await prisma.$transaction(async tx=>{
      const ids=input.devices.map(d=>d.id);
      const rows=await tx.device.findMany({where:{id:{in:ids}},select:stockSelect});
      const devices=rows.map(snapshot);
      const map=new Map(devices.map(d=>[d.id,d]));
      const issues=input.devices.flatMap(expected=>{
        const row=map.get(expected.id),message=operationIssue(input.mode,row,expected,input.destinationId);
        return message?[{id:expected.id,code:row?.serialNumber??row?.internalCode??expected.id,message}]:[];
      });
      if(issues.length)return {kind:'invalid' as const,issues};
      if(input.mode!=='ASSIGNMENT'&&!await tx.location.findFirst({where:{id:input.destinationId,isActive:true},select:{id:true}}))return {kind:'destination' as const};
      const batchId='LOTE-'+randomUUID().toUpperCase();
      const now=new Date();
      const targetStatus:DeviceStatus=input.mode==='TRANSFER'?'IN_STOCK':input.mode==='ASSIGNMENT'?'ASSIGNED':input.returnStatus!;
      const data:Prisma.DeviceUpdateManyMutationInput=input.mode==='ASSIGNMENT'
        ?{status:targetStatus,assignedTo:input.recipient!,assignmentReference:input.reference||null,assignedAt:now}
        :{status:targetStatus,assignedTo:null,assignmentReference:null,assignedAt:null};
      // Each selected version is checked in one conditional UPDATE.
      const update=await tx.device.updateMany({where:{OR:rows.map(r=>({id:r.id,status:r.status,currentLocationId:r.currentLocationId,updatedAt:r.updatedAt}))},
        data:{...data,...(input.mode==='ASSIGNMENT'?{}:{currentLocationId:input.destinationId!})}});
      if(update.count!==ids.length)throw Object.assign(new Error('Concurrent change'),{code:'P2034'});
      await tx.inventoryMovement.createMany({data:rows.map(r=>({
        deviceId:r.id,type:input.mode,actorId:user.id,batchId,
        fromLocationId:r.currentLocationId,toLocationId:input.mode==='ASSIGNMENT'?null:input.destinationId!,
        previousStatus:r.status,newStatus:targetStatus,recipient:input.mode==='ASSIGNMENT'?input.recipient!:input.mode==='RETURN'?r.assignedTo:null,
        reference:input.reference||null,notes:input.notes||null,
      }))});
      await tx.auditLog.create({data:{action:'INVENTORY_MOVEMENT',entityType:'DeviceBatch',entityId:batchId,actorId:user.id,details:{
        type:input.mode,devices:devices.map(d=>({id:d.id,internalCode:d.internalCode,serialNumber:d.serialNumber,fromLocationId:d.currentLocationId,previousStatus:d.status,previousRecipient:d.assignedTo,previousAssignmentReference:d.assignmentReference})),
        toLocationId:input.mode==='ASSIGNMENT'?null:input.destinationId!,newStatus:targetStatus,recipient:input.recipient||null,reference:input.reference||null,notes:input.notes||null,
      }}});
      return {kind:'ok' as const,batchId,count:ids.length};
    },{isolationLevel:'Serializable',maxWait:5000,timeout:25000});
    if(result.kind==='invalid')return json({error:'No se realizó ningún movimiento. Revisa los POS indicados.',issues:result.issues},409);
    if(result.kind==='destination')return json({error:'Almacén de destino no disponible.'},400);
    return json({success:true,batchId:result.batchId,count:result.count},201);
  }catch(e){console.error('Error de operación por lote',e);const issue=inventoryOperationError(e);return json({error:issue.message},issue.status);}
}
