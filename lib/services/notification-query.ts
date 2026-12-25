import 'server-only';
import {prisma} from '@/lib/prisma';
import {alertRules,buildAlerts,localDay,withReadState} from './notifications';
export async function loadNotifications(userId:string,now=new Date()){
  const days=(n:number)=>new Date(now.getTime()-n*86400000);
  const [locations,stock,incomplete,oldRepair,lost,oldAssignments,openCounts,closedCounts]=await Promise.all([
    prisma.location.findMany({where:{isActive:true},select:{id:true,name:true}}),
    prisma.device.groupBy({by:['currentLocationId'],where:{status:'IN_STOCK'},_count:{_all:true}}),
    prisma.device.count({where:{status:{not:'RETIRED'},OR:[{serialNumber:null},{serialNumber:''},{imei:null},{imei:''},{model:{model:'V2s / T5940'},OR:[{imei2:null},{imei2:''}]}]}}),
    prisma.device.count({where:{status:'IN_REPAIR',updatedAt:{lte:days(alertRules.repairDays)}}}),
    prisma.device.count({where:{status:'LOST'}}),
    prisma.device.count({where:{status:'ASSIGNED',assignedAt:{lte:days(alertRules.assignmentDays)}}}),
    prisma.physicalCount.count({where:{status:'OPEN'}}),
    prisma.physicalCount.findMany({where:{status:'CLOSED',closedAt:{gte:days(7)}},select:{expectedCount:true,verifiedCount:true,exceptionCount:true}}),
  ]);
  const counts=new Map(stock.map(s=>[s.currentLocationId,s._count._all]));
  const alerts=buildAlerts({locations:locations.map(l=>({...l,stock:counts.get(l.id)??0})),incomplete,oldRepair,lost,oldAssignments,openCounts,countExceptions:closedCounts.filter(c=>c.verifiedCount<c.expectedCount||c.exceptionCount>0).length},localDay(now));
  const reads=await prisma.notificationRead.findMany({where:{userId,key:{in:alerts.map(a=>a.key)}},select:{key:true}});
  return withReadState(alerts,reads.map(r=>r.key));
}
