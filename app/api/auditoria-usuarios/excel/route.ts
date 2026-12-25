import ExcelJS from 'exceljs';
import {NextResponse} from 'next/server';
import {getCurrentUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {auditActions,auditEntities,canViewUserAudit,redactAudit} from '@/lib/services/user-audit';
import {parseUserAudit,userAuditWhere,auditTargets} from '@/lib/services/user-audit-query';
import {excelSafe,styleWorksheet,workbookResponse} from '@/lib/utils/excel-report';
export async function GET(request:Request){
  const user=await getCurrentUser();if(!user)return NextResponse.json({error:'No autenticado'},{status:401});if(!canViewUserAudit(user.role))return NextResponse.json({error:'Solo ADMIN'},{status:403});
  const where=await userAuditWhere(parseUserAudit(Object.fromEntries(new URL(request.url).searchParams)));
  const count=await prisma.auditLog.count({where});if(count>2000)return NextResponse.json({error:'Aplica filtros para exportar hasta 2000 eventos.'},{status:413});
  const rows=await prisma.auditLog.findMany({where,take:2000,orderBy:[{createdAt:'desc'},{id:'desc'}],include:{actor:{select:{name:true,email:true}}}});
  const targets=await auditTargets(rows),wb=new ExcelJS.Workbook(),sheet=wb.addWorksheet('Auditoría');
  sheet.columns=['Fecha UTC','Usuario','Correo','Acción','Módulo','Entidad','ID entidad','ID auditoría','Detalle'].map(header=>({header,width:header==='Detalle'?80:30}));
  for(const r of rows){const detail=JSON.stringify(redactAudit(r.details));sheet.addRow([r.createdAt.toISOString(),excelSafe(r.actor?.name),excelSafe(r.actor?.email),auditActions[r.action],auditEntities[r.entityType]??r.entityType,excelSafe(r.entityId?targets.get(r.entityId):''),r.entityId??'',r.id,detail.length>30000?detail.slice(0,30000)+'… [Consulta detalle completo en el sistema]':detail]);}
  styleWorksheet(sheet);return workbookResponse(wb,'auditoria-usuarios');
}
