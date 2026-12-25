import {NextResponse} from 'next/server';
import {getCurrentUser,isSameOrigin} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {loadNotifications} from '@/lib/services/notification-query';
import {z} from 'zod';
const json=(data:object,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(request:Request){
  const user=await getCurrentUser();if(!user)return json({error:'No autenticado'},401);
  try{
    const alerts=await loadNotifications(user.id);
    return json({unread:alerts.filter(a=>!a.read).length,role:user.role,...(new URL(request.url).searchParams.get('summary')==='1'?{}:{alerts})});
  }catch(error){console.error('Error consultando notificaciones',error);return json({error:'No se pudieron cargar las alertas',role:user.role},500);}
}
const input=z.discriminatedUnion('action',[z.object({action:z.literal('all')}).strict(),z.object({action:z.literal('read'),key:z.string().min(1).max(180)}).strict()]);
export async function POST(request:Request){
  if(!isSameOrigin(request))return json({error:'Origen no autorizado'},403);
  const user=await getCurrentUser();if(!user)return json({error:'No autenticado'},401);
  const parsed=input.safeParse(await request.json().catch(()=>null));if(!parsed.success)return json({error:'Solicitud inválida'},400);
  try{
    const alerts=await loadNotifications(user.id),data=parsed.data;
    const chosen=data.action==='all'?alerts.filter(a=>!a.read):alerts.filter(a=>a.key===data.key&&!a.read);
    if(chosen.length)await prisma.notificationRead.createMany({data:chosen.map(a=>({userId:user.id,key:a.key})),skipDuplicates:true});
    // Markers are daily; old receipts are no longer useful after 30 days.
    await prisma.notificationRead.deleteMany({where:{userId:user.id,readAt:{lt:new Date(Date.now()-30*86400000)}}});
    return json({success:true});
  }catch(error){console.error('Error marcando notificaciones',error);return json({error:'No se pudieron marcar las alertas'},500);}
}
