import {NextResponse} from 'next/server';
import {getCurrentUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {labelSelect} from '@/lib/services/label-query';
import {exactIdentifierWhere,searchIdentifierWhere} from '@/lib/services/stock-operation-query';
const json=(data:object,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(request:Request){
  const user=await getCurrentUser();if(!user)return json({error:'No autenticado'},401);
  const params=new URL(request.url).searchParams;
  const code=(params.get('code')??'').trim();
  if(code){if(code.length>100)return json({error:'Código inválido'},400);const rows=await prisma.device.findMany({where:exactIdentifierWhere([code]),select:labelSelect,take:2});if(rows.length!==1)return json({error:rows.length?'Código ambiguo. Revisa los identificadores.':'No se encontró un POS con ese código.'},rows.length?409:404);return json({device:rows[0]});}
  const q=(params.get('q')??'').trim().slice(0,100),location=params.get('locationId')??'',raw=Number(params.get('page')??1),page=Number.isSafeInteger(raw)&&raw>0?Math.min(raw,10000):1;
  const rows=await prisma.device.findMany({where:{...(location?{currentLocationId:location}:{}),...(q?searchIdentifierWhere(q):{})},select:labelSelect,orderBy:[{createdAt:'desc'},{id:'desc'}],take:31,skip:(page-1)*30});
  return json({devices:rows.slice(0,30),hasMore:rows.length>30});
}
