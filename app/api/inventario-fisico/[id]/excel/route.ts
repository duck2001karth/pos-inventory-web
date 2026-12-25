import ExcelJS from 'exceljs';
import {NextResponse} from 'next/server';
import {getCurrentUser,canExportReports} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {expectedSchema,readingsSchema,changesSchema,countSummary} from '@/lib/services/physical-count';
import type {DeviceSnapshot} from '@/lib/services/stock-operations';
const labels={MATCHED:'Verificado',EXTRA:'Sobrante',UNKNOWN:'Desconocido',AMBIGUOUS:'Ambiguo',ADDED:'Entrada al stock',REMOVED:'Salida del stock',EDITED:'Ficha modificada'};
function sheet(workbook:ExcelJS.Workbook,name:string,headers:string[]){
  const s=workbook.addWorksheet(name);s.columns=headers.map(header=>({header,width:header==='Código interno'?43:header==='Detalle'?55:header==='S/N'||header.startsWith('IMEI')?22:26}));
  const row=s.getRow(1);row.font={bold:true,color:{argb:'FFFFFFFF'}};row.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF253245'}};row.height=24;s.views=[{state:'frozen',ySplit:1}];s.autoFilter={from:{row:1,column:1},to:{row:1,column:headers.length}};return s;
}
const dev=(d:DeviceSnapshot|null)=>[d?.internalCode??'',d?.serialNumber??'',d?.imei??'',d?.imei2??'',d?.model??'',d?.location??'',d?.status??''];
const fields=['Código interno','S/N','IMEI 1','IMEI 2','Modelo','Ubicación','Estado'];
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser();if(!user)return NextResponse.json({error:'No autenticado'},{status:401});if(!canExportReports(user.role))return NextResponse.json({error:'Sin permiso de exportación'},{status:403});
  const {id}=await params,c=await prisma.physicalCount.findUnique({where:{id}});
  if(!c)return NextResponse.json({error:'Conteo no encontrado'},{status:404});
  const expected=expectedSchema.parse(c.expected),readings=readingsSchema.parse(c.readings),changes=c.changes?changesSchema.parse(c.changes):[],summary=countSummary(expected,readings);
  const workbook=new ExcelJS.Workbook();
  const s=sheet(workbook,'Resumen',['Concepto','Valor']);s.getColumn(2).width=65;
  for(const row of [['Almacén',c.locationName],['Estado',c.status],['Responsable de inicio',c.createdByName],['Inicio UTC',c.createdAt.toISOString()],['Responsable de cierre',c.closedByName??''],['Cierre UTC',c.closedAt?.toISOString()??''],['Esperados',summary.expected],['Verificados',summary.verified],[c.status==='OPEN'?'Pendientes':'Faltantes',summary.missing],['Sobrantes',summary.extra],['Desconocidos',summary.unknown],['Ambiguos',summary.ambiguous],['Cambios durante conteo',changes.length],['Notas',c.closingNotes??''],['Alcance','Foto inicial de POS en almacén. No ajusta el stock.']])s.addRow(row);
  const expectedSheet=sheet(workbook,'Foto inicial',fields);for(const d of expected)expectedSheet.addRow(dev(d));
  const missing=sheet(workbook,'Pendientes o faltantes',fields);for(const d of summary.missingRows)missing.addRow(dev(d));
  const scans=sheet(workbook,'Lecturas',['Código leído','Resultado',...fields,'Detalle','Responsable','Fecha UTC']);for(const r of readings)scans.addRow([r.code,labels[r.kind],...dev(r.device),r.detail,r.actor,r.at]);
  const diff=sheet(workbook,'Cambios de stock',['Cambio',...fields]);for(const change of changes)diff.addRow([labels[change.kind],...dev(change.device)]);
  // ExcelJS writes string identifiers as text, avoiding loss of leading zeroes.
  const buffer=await workbook.xlsx.writeBuffer();
  return new Response(new Uint8Array(buffer),{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename="inventario-fisico-'+id.replace(/[^a-zA-Z0-9_-]/g,'')+'.xlsx"','Cache-Control':'private, no-store'}});
}
