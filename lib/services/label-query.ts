import 'server-only';
import type {Prisma} from '@/app/generated/prisma/client';
export const labelSelect={id:true,internalCode:true,serialNumber:true,status:true,model:{select:{brand:true,model:true}},currentLocation:{select:{name:true}}} satisfies Prisma.DeviceSelect;
export type LabelDevice=Prisma.DeviceGetPayload<{select:typeof labelSelect}>;
