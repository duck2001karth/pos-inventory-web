export const alertRules={lowStock:5,repairDays:7,assignmentDays:30} as const;
export type AlertCategory='stock'|'quality'|'repair'|'lost'|'assignment'|'count';
export type Alert={key:string;category:AlertCategory;level:'danger'|'warning'|'info';title:string;detail:string;href:string;count:number;read:boolean};
export type AlertInput={locations:{id:string;name:string;stock:number}[];incomplete:number;oldRepair:number;lost:number;oldAssignments:number;openCounts:number;countExceptions:number};
export const localDay=(date:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/La_Paz',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export function buildAlerts(input:AlertInput,day:string):Omit<Alert,'read'>[]{
  const alerts:Omit<Alert,'read'>[]=[];
  function add(category:AlertCategory,scope:string,count:number,level:Alert['level'],title:string,detail:string,href:string){
    alerts.push({key:[day,category,scope,count].join(':'),category,count,level,title,detail,href});
  }
  for(const l of input.locations)if(l.stock<=alertRules.lowStock)add('stock',l.id,l.stock,l.stock===0?'danger':'warning',l.stock===0?'Sin stock disponible':'Stock bajo',l.name+': '+l.stock+' POS en almacén. Umbral: '+alertRules.lowStock+'.','/reportes?locationId='+encodeURIComponent(l.id)+'&status=IN_STOCK');
  if(input.lost)add('lost','all',input.lost,'danger','POS extraviados',input.lost+' equipos tienen el estado Extraviado.','/inventario?status=LOST');
  if(input.incomplete)add('quality','all',input.incomplete,'warning','Identificadores incompletos',input.incomplete+' POS activos tienen S/N o IMEI obligatorio sin registrar.','/auditoria-calidad?result=issues');
  if(input.oldRepair)add('repair','all',input.oldRepair,'warning','Reparaciones sin actualización',input.oldRepair+' POS en reparación no se actualizaron en al menos '+alertRules.repairDays+' días.','/inventario?status=IN_REPAIR');
  if(input.oldAssignments)add('assignment','all',input.oldAssignments,'info','Asignaciones antiguas',input.oldAssignments+' POS siguen asignados desde hace '+alertRules.assignmentDays+' días o más. No implica vencimiento.','/asignaciones/activas');
  if(input.openCounts)add('count','all',input.openCounts,'info','Conteos físicos abiertos',input.openCounts+' conteos pendientes de finalizar.','/inventario-fisico?status=OPEN');
  if(input.countExceptions)add('count','exceptions',input.countExceptions,'warning','Conteos cerrados con diferencias',input.countExceptions+' conteos cerrados durante los últimos 7 días tienen faltantes o excepciones sin ajuste automático.','/inventario-fisico?status=CLOSED');
  const priority={danger:0,warning:1,info:2};
  return alerts.sort((a,b)=>priority[a.level]-priority[b.level]||a.title.localeCompare(b.title)||a.key.localeCompare(b.key));
}
export function withReadState(alerts:Omit<Alert,'read'>[],keys:string[]):Alert[]{const read=new Set(keys);return alerts.map(a=>({...a,read:read.has(a.key)}));}
