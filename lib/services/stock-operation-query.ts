import 'server-only';
import type { Prisma } from '@/app/generated/prisma/client';
import { normalizeCode, type DeviceSnapshot } from './stock-operations';

export const stockSelect = {
  id:true, internalCode:true, serialNumber:true, imei:true, imei2:true, status:true, currentLocationId:true, updatedAt:true,
  assignedTo:true, assignmentReference:true, currentLocation:{select:{name:true}}, model:{select:{brand:true,model:true}}
} satisfies Prisma.DeviceSelect;
export type StockRow = Prisma.DeviceGetPayload<{select:typeof stockSelect}>;
export function snapshot(row:StockRow):DeviceSnapshot {
  const {currentLocation,model,updatedAt,...rest}=row;
  return {...rest,location:currentLocation.name,model:model.brand+' '+model.model,updatedAt:updatedAt.toISOString()};
}
export function exactIdentifierWhere(codes:string[]):Prisma.DeviceWhereInput {
  const values=[...new Set(codes.map(normalizeCode))];
  return {OR:[
    {internalCode:{in:values,mode:'insensitive'}},{serialNumber:{in:values,mode:'insensitive'}},
    {imei:{in:values,mode:'insensitive'}},{imei2:{in:values,mode:'insensitive'}},
  ]};
}
export function searchIdentifierWhere(q:string):Prisma.DeviceWhereInput {
  return {OR:[
    {internalCode:{contains:q,mode:'insensitive'}},{serialNumber:{contains:q,mode:'insensitive'}},
    {imei:{contains:q}},{imei2:{contains:q}},{assignedTo:{contains:q,mode:'insensitive'}},
    {assignmentReference:{contains:q,mode:'insensitive'}},
  ]};
}
