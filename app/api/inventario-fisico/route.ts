import { NextResponse } from 'next/server';
import { getCurrentUser, canMoveDevices, isSameOrigin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { countStartInput } from '@/lib/services/physical-count';
import { snapshot, stockSelect } from '@/lib/services/stock-operation-query';
import { inventoryOperationError } from '@/lib/services/device-operations';
const json=(data:object,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request:Request){
  if(!isSameOrigin(request))return json({error:'Origen no autorizado'},403);
  const user=await getCurrentUser();if(!user)return json({error:'No autenticado'},401);
  if(!canMoveDevices(user.role))return json({error:'Sin permisos para contar el inventario'},403);
  const input=countStartInput.safeParse(await request.json().catch(()=>null));if(!input.success)return json({error:'Selecciona un almacén válido'},400);
  try{
    const result=await prisma.$transaction(async tx=>{
      const location=await tx.location.findFirst({where:{id:input.data.locationId,isActive:true},select:{id:true,name:true,code:true}});
      if(!location)return {kind:'invalid' as const};
      const old=await tx.physicalCount.findUnique({where:{openKey:location.id},select:{id:true}});
      if(old)return {kind:'exists' as const,id:old.id};
      const expected=(await tx.device.findMany({where:{currentLocationId:location.id,status:'IN_STOCK'},select:stockSelect,orderBy:{id:'asc'}})).map(snapshot);
      const count=await tx.physicalCount.create({data:{locationId:location.id,locationName:location.name+' ('+location.code+')',openKey:location.id,expected,readings:[],expectedCount:expected.length,createdById:user.id,createdByName:user.name},select:{id:true}});
      await tx.auditLog.create({data:{action:'CREATE',entityType:'PhysicalCount',entityId:count.id,actorId:user.id,details:{locationId:location.id,expectedCount:expected.length}}});
      return {kind:'ok' as const,id:count.id};
    },{isolationLevel:'Serializable',timeout:25000,maxWait:5000});
    if(result.kind==='invalid')return json({error:'Almacén no disponible'},400);
    // Resume the existing open count rather than creating competing sessions.
    return json({success:true,id:result.id,resumed:result.kind==='exists'},result.kind==='ok'?201:200);
  }catch(e){
    if(typeof e==='object'&&e!==null&&'code' in e&&e.code==='P2002')return json({error:'Ya se abrió un conteo para este almacén. Actualiza el listado.'},409);
    console.error('Error iniciando conteo',e);const issue=inventoryOperationError(e);return json({error:issue.message},issue.status);
  }
}
