import 'server-only';
import {prisma} from '@/lib/prisma';
import type { AuditAction, Prisma } from '@/app/generated/prisma/client';
import {auditActions,auditEntities} from './user-audit';
export type AuditFilters={q:string;action:string;entity:string;actor:string;from:string;to:string};
const get=(p:Record<string,string|string[]|undefined>,key:string)=>typeof p[key]==='string'?(p[key] as string).trim():'';
const date=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v?v:'';
export function parseUserAudit(p:Record<string,string|string[]|undefined>):AuditFilters {
  const action=get(p,'action'),entity=get(p,'entity');
  return {q:get(p,'q').slice(0,100),action:Object.hasOwn(auditActions,action)?action:'',entity:Object.hasOwn(auditEntities,entity)?entity:'',actor:get(p,'actor').slice(0,100),from:date(get(p,'from')),to:date(get(p,'to'))};
}
export function userAuditParams(filters:AuditFilters,page=1){const params=new URLSearchParams();for(const [k,v] of Object.entries(filters))if(v)params.set(k,v);if(page>1)params.set('page',String(page));return params;}
export async function userAuditWhere(f:AuditFilters):Promise<Prisma.AuditLogWhereInput>{
  const and:Prisma.AuditLogWhereInput[]=[];
  if(f.action)and.push({action:f.action as AuditAction});
  if(f.entity)and.push({entityType:f.entity});
  if(f.actor)and.push({actorId:f.actor});
  if(f.from||f.to)and.push({createdAt:{...(f.from?{gte:new Date(f.from+'T00:00:00-04:00')}:{}),...(f.to?{lt:new Date(new Date(f.to+'T00:00:00-04:00').getTime()+86400000)}:{})}});
  if(f.q){
    const q=f.q;
    const [devices,users,locations]=await Promise.all([
      prisma.device.findMany({where:{OR:[{internalCode:{contains:q,mode:'insensitive'}},{serialNumber:{contains:q,mode:'insensitive'}},{imei:{contains:q}},{imei2:{contains:q}}]},select:{id:true}}),
      prisma.user.findMany({where:{OR:[{name:{contains:q,mode:'insensitive'}},{email:{contains:q,mode:'insensitive'}}]},select:{id:true}}),
      prisma.location.findMany({where:{OR:[{name:{contains:q,mode:'insensitive'}},{code:{contains:q,mode:'insensitive'}}]},select:{id:true}})
    ]);
    const paths=[['email'],['serialNumber'],['internalCode'],['reference'],['device','serialNumber'],['device','internalCode'],['before','serialNumber'],['after','serialNumber'],['before','email'],['after','email'],['name'],['code']];
    const batches=devices.length?await prisma.inventoryMovement.findMany({where:{deviceId:{in:devices.map(d=>d.id)},batchId:{not:null}},select:{batchId:true},distinct:['batchId']}):[];
    const ids=[...devices,...users,...locations].map(x=>x.id).concat(batches.flatMap(b=>b.batchId?[b.batchId]:[]));
    const or:Prisma.AuditLogWhereInput[]=[{id:{contains:q,mode:'insensitive'}},{entityId:{contains:q,mode:'insensitive'}},{actor:{is:{OR:[{name:{contains:q,mode:'insensitive'}},{email:{contains:q,mode:'insensitive'}}]}}},...paths.map(path=>({details:{path,string_contains:q,mode:'insensitive' as const}}))];
    if(ids.length)or.push({entityId:{in:ids}});
    and.push({OR:or});
  }
  return and.length?{AND:and}:{};
}
export async function auditTargets(rows:{entityType:string;entityId:string|null}[]){
  const ids=(types:string[])=>[...new Set(rows.filter(r=>types.includes(r.entityType)&&r.entityId).map(r=>r.entityId!))];
  const [devices,users,locations]=await Promise.all([
    prisma.device.findMany({where:{id:{in:ids(['Device'])}},select:{id:true,serialNumber:true,internalCode:true}}),
    prisma.user.findMany({where:{id:{in:ids(['User','UserSession'])}},select:{id:true,name:true,email:true}}),
    prisma.location.findMany({where:{id:{in:ids(['Location'])}},select:{id:true,name:true,code:true}})
  ]);
  return new Map<string,string>([...devices.map(d=>[d.id,d.serialNumber??d.internalCode] as const),...users.map(u=>[u.id,u.name+' · '+u.email] as const),...locations.map(l=>[l.id,l.name+' · '+l.code] as const)]);
}
