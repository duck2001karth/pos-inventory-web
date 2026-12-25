import { z } from 'zod';

export const MAX_OPERATION = 100;
export const MAX_SCAN = 100;
export const operationModes = ['TRANSFER','ASSIGNMENT','RETURN'] as const;
export type OperationMode = typeof operationModes[number];
export const normalizeCode = (value: string) => value.trim().toUpperCase();
export function splitCodes(value: string) { return value.split(/[\s,;]+/).map(normalizeCode).filter(Boolean); }
export const codeList = z.array(z.string().trim().min(1).max(100)).min(1).max(MAX_SCAN);
export const idSchema = z.string().min(1).max(100);
export const deviceSnapshotSchema = z.object({
  id: z.string(), internalCode: z.string(), serialNumber: z.string().nullable(), imei: z.string().nullable(), imei2: z.string().nullable(),
  status: z.string(), currentLocationId: z.string(), location: z.string(), model: z.string(),
  assignedTo: z.string().nullable(), assignmentReference: z.string().nullable(), updatedAt: z.iso.datetime(),
});
export type DeviceSnapshot = z.infer<typeof deviceSnapshotSchema>;
export function codeIndex(rows: DeviceSnapshot[]) {
  const index = new Map<string, Map<string, DeviceSnapshot>>();
  for (const row of rows) for (const raw of [row.internalCode,row.serialNumber,row.imei,row.imei2]) {
    if (!raw?.trim()) continue;
    const key=normalizeCode(raw);
    const entries=index.get(key)??new Map<string,DeviceSnapshot>();
    entries.set(row.id,row);index.set(key,entries);
  }
  return index;
}
export const lookupInput = z.object({mode:z.enum(operationModes),codes:codeList,sourceId:idSchema.optional()}).strict();
export const operationInput = z.object({
  mode: z.enum(operationModes),
  devices: z.array(z.object({id:idSchema,expectedUpdatedAt:z.iso.datetime(),fromLocationId:idSchema}).strict()).min(1).max(MAX_OPERATION),
  destinationId: idSchema.optional(),
  recipient: z.string().trim().max(200).optional(),
  reference: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
  returnStatus: z.enum(['IN_STOCK','IN_REPAIR']).optional(),
}).strict().superRefine((d,ctx)=>{
  if(new Set(d.devices.map(x=>x.id)).size!==d.devices.length)ctx.addIssue({code:'custom',path:['devices'],message:'Hay POS repetidos en la selección.'});
  if(d.mode!=='RETURN'&&new Set(d.devices.map(x=>x.fromLocationId)).size!==1)ctx.addIssue({code:'custom',path:['devices'],message:'Selecciona POS de un solo almacén de origen.'});
  if(d.mode==='ASSIGNMENT'&&!d.recipient?.trim())ctx.addIssue({code:'custom',path:['recipient'],message:'Indica el comercio o responsable que recibe los POS.'});
  if(d.mode!=='ASSIGNMENT'&&!d.destinationId)ctx.addIssue({code:'custom',path:['destinationId'],message:'Selecciona el almacén de destino.'});
  if(d.mode==='RETURN'&&!d.returnStatus)ctx.addIssue({code:'custom',path:['returnStatus'],message:'Indica la condición de devolución.'});
  if(d.mode==='RETURN'&&d.returnStatus==='IN_REPAIR'&&!d.notes?.trim())ctx.addIssue({code:'custom',path:['notes'],message:'Describe el daño o motivo de reparación.'});
});
export type OperationInput = z.infer<typeof operationInput>;
export function eligibleStatus(mode:OperationMode) {return mode==='RETURN'?'ASSIGNED':'IN_STOCK';}
export function operationIssue(mode:OperationMode, row:DeviceSnapshot|undefined, expected: OperationInput['devices'][number], destinationId?:string) {
  if(!row)return 'POS no encontrado.';
  if(row.status!==eligibleStatus(mode))return mode==='RETURN'?'El POS ya no está asignado.':'El POS no está disponible en almacén.';
  if(row.updatedAt!==expected.expectedUpdatedAt||row.currentLocationId!==expected.fromLocationId)return 'La ficha cambió desde la selección. Vuelve a buscar el POS.';
  if(mode==='TRANSFER'&&row.currentLocationId===destinationId)return 'El destino coincide con el almacén de origen.';
  return null;
}
export function editAssignmentIssue(before:{status:string;currentLocationId:string;assignedTo:string|null}, input:{status?:string;currentLocationId?:string}) {
  if(input.status==='ASSIGNED'&&before.status!=='ASSIGNED')return 'Usa Asignaciones para indicar el comercio o responsable.';
  if((before.status==='ASSIGNED'||before.assignedTo)&&((input.status&&input.status!==before.status)||(input.currentLocationId&&input.currentLocationId!==before.currentLocationId)))return 'Registra una devolución antes de cambiar la ubicación o el estado.';
  return null;
}
