import { NextResponse } from 'next/server';
import { getCurrentUser, canMoveDevices, isSameOrigin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { codeIndex, eligibleStatus, lookupInput, normalizeCode, operationModes, type OperationMode } from '@/lib/services/stock-operations';
import { exactIdentifierWhere, searchIdentifierWhere, snapshot, stockSelect } from '@/lib/services/stock-operation-query';
const json=(data:object,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request) {
  const user=await getCurrentUser();if(!user)return json({error:'No autenticado'},401);
  if(!canMoveDevices(user.role))return json({error:'Sin permisos para registrar operaciones'},403);
  const params=new URL(request.url).searchParams;
  const mode=params.get('mode') as OperationMode;
  if(!operationModes.includes(mode))return json({error:'Operación inválida'},400);
  const q=(params.get('q')??'').trim().slice(0,100),sourceId=params.get('sourceId')??'';
  if(mode!=='RETURN'&&!sourceId)return json({error:'Selecciona origen'},400);
  const n=Number(params.get('page')||1),page=Number.isSafeInteger(n)&&n>0?Math.min(n,10000):1;
  const where={status:eligibleStatus(mode) as 'ASSIGNED'|'IN_STOCK',...(sourceId?{currentLocationId:sourceId}:{}),...(q?searchIdentifierWhere(q):{})};
  const rows=await prisma.device.findMany({where,select:stockSelect,orderBy:[{serialNumber:'asc'},{id:'asc'}],skip:(page-1)*40,take:41});
  return json({devices:rows.slice(0,40).map(snapshot),hasMore:rows.length>40});
}
export async function POST(request:Request) {
  if(!isSameOrigin(request))return json({error:'Origen no autorizado'},403);
  const user=await getCurrentUser();if(!user)return json({error:'No autenticado'},401);
  if(!canMoveDevices(user.role))return json({error:'Sin permisos'},403);
  const parsed=lookupInput.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return json({error:'Introduce entre 1 y 100 códigos válidos (máximo 100 caracteres por código).'},400);
  const {mode,sourceId,codes}=parsed.data;
  if(mode!=='RETURN'&&!sourceId)return json({error:'Selecciona almacén de origen'},400);
  const rows=await prisma.device.findMany({where:exactIdentifierWhere(codes),select:stockSelect});
  const index=codeIndex(rows.map(snapshot));
  const selected=new Map<string,ReturnType<typeof snapshot>>(),issues:{code:string;message:string}[]=[];
  for(const raw of codes){
    const code=normalizeCode(raw),matches=[...(index.get(code)?.values()??[])];
    if(matches.length!==1){issues.push({code,message:matches.length?'Código ambiguo: coincide con varios POS.':'No encontrado.'});continue;}
    const d=matches[0];
    if(d.status!==eligibleStatus(mode)||(sourceId&&sourceId!==d.currentLocationId)){issues.push({code,message:'No disponible para esta operación: '+d.status+' · '+d.location});continue;}
    if(selected.has(d.id)){issues.push({code,message:'POS repetido en esta lectura.'});continue;}
    selected.set(d.id,d);
  }
  return json({devices:[...selected.values()],issues});
}
