import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { prisma } from '@/lib/prisma';
import { canExportReports, getCurrentUser } from '@/lib/auth';
import { loadQualityAudit } from '@/lib/services/quality-audit-query';
import { auditSummary, filterAuditRows, parseAuditFilters, EXPECTED_SUNMI_SERIAL_LENGTH, type AuditResult } from '@/lib/services/quality-audit';

const colors: Record<AuditResult, { fg: string; bg: string }> = {
  CORRECTO: { fg:'FF126E4A', bg:'FFEAF8F1' },
  REVISAR: { fg:'FF89500A', bg:'FFFFF6E7' },
  INCORRECTO: { fg:'FFB62B42', bg:'FFFFF0F1' },
};
function styleHeader(sheet: ExcelJS.Worksheet) {
  sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
  sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF253245'}};
  sheet.getRow(1).height=24;
  sheet.views=[{state:'frozen',ySplit:1}];
  sheet.autoFilter={from:{row:1,column:1},to:{row:1,column:sheet.columnCount}};
}
export async function GET(request: Request) {
  const user=await getCurrentUser();
  if(!user) return NextResponse.json({error:'No autenticado'},{status:401});
  if(!canExportReports(user.role)) return NextResponse.json({error:'Sin permisos de auditoría'},{status:403});
  const all = await loadQualityAudit();
  const filters=parseAuditFilters(Object.fromEntries(new URL(request.url).searchParams),'all');
  const rows=filterAuditRows(all,filters);
  const summary=auditSummary(rows);
  const workbook=new ExcelJS.Workbook();
  const sheet=workbook.addWorksheet('Auditoría');
  sheet.columns=[
    {header:'Código interno',key:'code',width:36},{header:'Marca',key:'brand',width:14},{header:'Modelo',key:'model',width:22},
    {header:'S/N completo',key:'serial',width:34},{header:'Longitud S/N',key:'length',width:15},
    {header:'IMEI 1',key:'imei',width:20},{header:'IMEI 2',key:'imei2',width:20},{header:'Estado',key:'status',width:18},
    {header:'Ubicación',key:'location',width:24},{header:'Resultado',key:'result',width:16},{header:'Hallazgos',key:'issues',width:64},
    {header:'Recomendaciones',key:'recommendations',width:64},{header:'Fecha',key:'date',width:22}
  ];
  styleHeader(sheet);
  for(const key of ['code','serial','imei','imei2']) sheet.getColumn(key).numFmt='@';
  const detail=workbook.addWorksheet('Hallazgos');
  detail.columns=[
    {header:'Código interno',key:'code',width:36},{header:'Modelo',key:'model',width:24},{header:'Campo',key:'field',width:18},
    {header:'Valor registrado',key:'value',width:36},{header:'Resultado',key:'severity',width:16},{header:'Problema',key:'message',width:72},{header:'Recomendación',key:'recommendation',width:72},
  ];
  styleHeader(detail);
  detail.getColumn('value').numFmt='@';
  detail.getColumn('code').numFmt='@';
  for(const d of rows){
    const row=sheet.addRow({code:d.internalCode,brand:d.model.brand,model:d.model.model,serial:d.serialNumber??'',length:d.serialNumber?.length??0,imei:d.imei??'',imei2:d.imei2??'',status:d.status,location:d.currentLocation.name,result:d.result,issues:d.findings.map(f=>f.field+': '+f.message).join('\n'),recommendations:d.findings.map(f=>f.recommendation).join('\n'),date:d.createdAt});
    row.getCell('issues').alignment={wrapText:true,vertical:'top'};
    row.getCell('recommendations').alignment={wrapText:true,vertical:'top'};
    row.height=Math.min(120,Math.max(20,d.findings.length*40));
    const c=colors[d.result];row.getCell('result').font={bold:true,color:{argb:c.fg}};row.getCell('result').fill={type:'pattern',pattern:'solid',fgColor:{argb:c.bg}};
    for(const f of d.findings){
      const value=f.field==='S/N'?d.serialNumber:f.field==='IMEI 1'?d.imei:f.field==='IMEI 2'?d.imei2:d.model.model;
      const line=detail.addRow({code:d.internalCode,model:d.model.model,field:f.field,value:value??'',severity:f.severity,message:f.message,recommendation:f.recommendation});
      line.getCell('message').alignment={wrapText:true,vertical:'top'};
      line.getCell('recommendation').alignment={wrapText:true,vertical:'top'};
      line.height=48;
      const tone=colors[f.severity];line.getCell('severity').font={bold:true,color:{argb:tone.fg}};line.getCell('severity').fill={type:'pattern',pattern:'solid',fgColor:{argb:tone.bg}};
    }
  }
  const sum=workbook.addWorksheet('Resumen');
  sum.addRows([['Resultado','Cantidad'],['CORRECTO',summary.CORRECTO],['REVISAR',summary.REVISAR],['INCORRECTO',summary.INCORRECTO],['Total exportado',summary.total],['Total auditado',all.length],[],['Longitud S/N',`${EXPECTED_SUNMI_SERIAL_LENGTH} caracteres como referencia SUNMI V2s / V2 PRO; divergencias requieren cotejar etiqueta.`],['Conservación','No se truncan ni se modifican identificadores.'],['Filtro resultado',filters.result],['Filtro campo',filters.field||'Todos']]);
  sum.getColumn(1).width=28;sum.getColumn(2).width=105;
  await prisma.auditLog.create({data:{action:'UPDATE',entityType:'QualityAudit',actorId:user.id,details:{total:rows.length,correct:summary.CORRECTO,review:summary.REVISAR,incorrect:summary.INCORRECTO,totalAnalyzed:all.length}}});
  const buffer=await workbook.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buffer),{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':`attachment; filename="auditoria-calidad-${new Date().toISOString().slice(0,10)}.xlsx"`,'Cache-Control':'private, no-store'}});
}
