export const auditActions = { CREATE:'Creación', UPDATE:'Modificación', DELETE:'Eliminación / retiro', LOGIN:'Inicio de sesión', LOGOUT:'Cierre de sesión', INVENTORY_MOVEMENT:'Movimiento de inventario', STATUS_CHANGE:'Cambio de estado' } as const;
export const auditEntities:Record<string,string>={User:'Usuario',UserSession:'Sesión',Device:'Dispositivo POS',DeviceBatch:'Lote de operaciones',DeviceDeletion:'Eliminación de POS',Location:'Almacén',QualityAudit:'Auditoría de calidad',PhysicalCount:'Inventario físico'};
export const canViewUserAudit=(role:string|null|undefined)=>role==='ADMIN';
type Value=string|number|boolean|null|Value[]|{[key:string]:Value};
const sensitive=/password|passwd|passphrase|contrase(?:n|ñ)a|hash|secret|token|authorization|cookie|credential|api.?key|database.?url|direct.?url|private.?key/i;
export function redactAudit(value:unknown):Value {
  if(value===null||typeof value==='string'||typeof value==='number'||typeof value==='boolean')return value;
  if(Array.isArray(value))return value.map(redactAudit);
  if(typeof value==='object'&&value!==null)return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,(key==='passwordChanged'&&typeof v==='boolean')?v:sensitive.test(key)?'[oculto]':redactAudit(v)]));
  return null;
}
function object(value:Value|undefined):Record<string,Value>|null{return value!==null&&typeof value==='object'&&!Array.isArray(value)?value:null;}
const format=(v:Value|undefined)=>v===undefined?'No registrado':v===null?'Sin valor':typeof v==='object'?JSON.stringify(v):typeof v==='boolean'?(v?'Sí':'No'):String(v);
export function auditChanges(raw:unknown){
  const value=object(redactAudit(raw));const before=object(value?.before),after=object(value?.after);
  if(!before||!after)return [];
  // For old logs the "after" object can be partial. Never interpret a missing field as deleted.
  return Object.keys(after).filter(key=>JSON.stringify(before[key])!==JSON.stringify(after[key])).map(key=>({field:key,before:format(before[key]),after:format(after[key])}));
}
export const auditFieldLabels:Record<string,string>={name:'Nombre',email:'Correo',role:'Rol',isActive:'Activo',serialNumber:'S/N',imei:'IMEI 1',imei2:'IMEI 2',status:'Estado',modelId:'Modelo (ID)',currentLocationId:'Ubicación (ID)',notes:'Observaciones',assignedTo:'Responsable',assignmentReference:'Referencia',assignedAt:'Fecha asignación',address:'Dirección',description:'Descripción'};
