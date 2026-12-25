import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Download, Eye, Pencil, Search, ChevronLeft, ChevronRight, RotateCcw, ShieldAlert } from 'lucide-react';
import { requireUser, canExportReports, canManageDevices } from '@/lib/auth';
import { loadQualityAudit } from '@/lib/services/quality-audit-query';
import { auditSummary, filterAuditRows, parseAuditFilters, auditParams, EXPECTED_SUNMI_SERIAL_LENGTH, type AuditResult, type AuditFilters } from '@/lib/services/quality-audit';
import StatusBadge from '@/components/ui/status-badge';
import PageLoading from '@/components/ui/page-loading';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const pageSize = 25;
const number = (value: number) => value.toLocaleString('es-BO');
const tones: Record<AuditResult, string> = {
  CORRECTO: 'bg-[var(--app-success-soft)] text-[var(--app-success)]',
  REVISAR: 'bg-[var(--app-warning-soft)] text-[var(--app-warning)]',
  INCORRECTO: 'bg-[var(--app-danger-soft)] text-[var(--app-danger)]',
};

export default function QualityAuditPage(props: Props) {
  return <Suspense fallback={<PageLoading label="Analizando calidad del inventario..."/>}><QualityAuditContent {...props}/></Suspense>;
}

async function QualityAuditContent({searchParams}: Props) {
  const user = await requireUser();
  if (!canExportReports(user.role)) redirect('/dashboard');
  const params = await searchParams;
  const filters = parseAuditFilters(params);
  const rows = await loadQualityAudit();
  const summary = auditSummary(rows);
  const filtered = filterAuditRows(rows, filters);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rawPage = Number(Array.isArray(params.page) ? params.page[0] : (params.page ?? 1));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, totalPages) : 1;
  const displayed = filtered.slice((page-1)*pageSize, page*pageSize);
  const url = (f: AuditFilters, p?: number) => '/auditoria-calidad?' + auditParams(f,p);
  const canEdit = canManageDevices(user.role);
  const fieldCounts = ['S/N', 'IMEI 1', 'IMEI 2', 'Modelo'].map(field => ({ field, count: rows.filter(row => row.findings.some(f => f.field === field)).length }));
  const cards = [
    { label: 'Dispositivos analizados', value: summary.total, result: 'all' as const, icon: ClipboardCheck, tone: 'bg-[var(--app-hover)] text-[var(--app-fg)]' },
    { label: 'Correctos', value: summary.CORRECTO, result: 'CORRECTO' as const, icon: CheckCircle2, tone: tones.CORRECTO },
    { label: 'Requieren revisión', value: summary.REVISAR, result: 'REVISAR' as const, icon: AlertTriangle, tone: tones.REVISAR },
    { label: 'Incorrectos', value: summary.INCORRECTO, result: 'INCORRECTO' as const, icon: ShieldAlert, tone: tones.INCORRECTO },
  ];
  return <main className="min-w-0 space-y-6 px-4 py-6 pb-12 sm:px-6 xl:px-8">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0"><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Auditoría de calidad de dispositivos</h1><p className="mt-2 max-w-3xl text-sm text-[var(--app-muted)]">Identifica inconsistencias en S/N, IMEI y modelos. Consulta cada hallazgo y corrige los datos desde la ficha del equipo.</p></div>
      <a href="/api/reports/quality" className="app-primary"><Download size={18}/> Descargar Excel completo</a>
    </header>

    <section aria-label="Resumen de auditoría" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
      {cards.map(({label,value,result,icon:Icon,tone}) => <Link key={result} href={url({result,q:'',field:''})} aria-current={filters.result===result && !filters.q && !filters.field ? 'page' : undefined} className={`app-panel flex min-w-0 items-start gap-3 p-4 transition hover:bg-[var(--app-hover)] ${filters.result===result && !filters.q && !filters.field ? '!border-[var(--app-accent)]' : ''}`}><span className={`shrink-0 rounded-xl p-3 ${tone}`}><Icon size={22}/></span><div className="min-w-0"><p className="text-xs font-medium text-[var(--app-muted)]">{label}</p><p className="mt-1 text-3xl font-bold tabular-nums">{number(value)}</p></div></Link>)}
    </section>
    <section className="app-panel grid min-w-0 gap-4 p-4 sm:p-5 lg:grid-cols-[1fr_1fr]">
      <div><h2 className="font-bold">Hallazgos por campo</h2><p className="mt-1 text-xs text-[var(--app-muted)]">Un dispositivo puede tener más de un campo observado.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          {fieldCounts.map(({field,count})=><Link key={field} href={url({result:'issues',q:'',field:field as AuditFilters['field']})} className={`min-w-0 rounded-xl border p-3 transition hover:bg-[var(--app-hover)] ${filters.field===field?'border-[var(--app-accent)] bg-[var(--app-accent-soft)]':'border-[var(--app-border)]'}`}><p className="text-xs text-[var(--app-muted)]">{field}</p><p className="mt-1 text-xl font-bold tabular-nums">{number(count)}</p></Link>)}
        </div>
      </div>
      <div className="rounded-xl bg-[var(--app-inset,var(--app-hover))] p-4">
        <h2 className="flex items-center gap-2 font-bold"><ClipboardCheck size={18} className="text-[var(--app-accent)]"/> Criterios de revisión</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--app-muted)]"><strong className="text-[var(--app-fg)]">S/N esperado: {EXPECTED_SUNMI_SERIAL_LENGTH} caracteres</strong> en SUNMI V2s y V2 PRO, según la referencia de tu inventario. Una longitud distinta se marca para revisión; no se recorta ni se modifica.</p>
        <p className="mt-2 text-sm text-[var(--app-muted)]">IMEI: 15 dígitos y Luhn; el segundo es obligatorio para V2s según la regla del sistema. Los duplicados y formatos inválidos se clasifican como incorrectos.</p>
      </div>
    </section>

    <section className="app-panel min-w-0 overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] p-4 sm:p-5">
        <div><h2 className="text-lg font-bold">Detalle de registros</h2><p className="mt-1 text-sm text-[var(--app-muted)]">{number(filtered.length)} de {number(rows.length)} dispositivos · {number(summary.REVISAR+summary.INCORRECTO)} con observaciones en total</p></div>
        <a href={'/api/reports/quality?' + auditParams(filters)} className="app-secondary"><Download size={17}/> Exportar resultados filtrados</a>
      </header>

      <form key={auditParams(filters)} method="get" action="/auditoria-calidad" className="grid min-w-0 gap-3 border-b border-[var(--app-border)] p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-[minmax(240px,1.6fr)_minmax(160px,1fr)_minmax(150px,1fr)_auto] xl:items-end">
        <label className="min-w-0"><span className="mb-1.5 block text-xs font-semibold text-[var(--app-muted)]">Buscar registro</span><span className="app-search-field"><Search size={18} aria-hidden="true"/><input name="q" defaultValue={filters.q} maxLength={100} placeholder="Código interno, S/N, IMEI, almacén"/></span></label>
        <label className="min-w-0"><span className="mb-1.5 block text-xs font-semibold text-[var(--app-muted)]">Resultado</span><select name="result" defaultValue={filters.result} className="app-field"><option value="issues">Solo con hallazgos</option><option value="all">Todos los registros</option><option value="INCORRECTO">Incorrectos</option><option value="REVISAR">Requieren revisión</option><option value="CORRECTO">Correctos</option></select></label>
        <label className="min-w-0"><span className="mb-1.5 block text-xs font-semibold text-[var(--app-muted)]">Campo observado</span><select name="field" defaultValue={filters.field} className="app-field"><option value="">Todos los campos</option>{fieldCounts.map(({field})=><option key={field} value={field}>{field}</option>)}</select></label>
        <div className="flex gap-2"><button type="submit" className="app-primary flex-1"><Search size={17}/> Filtrar</button><Link href="/auditoria-calidad" className="app-icon-button !h-auto" aria-label="Restablecer filtros" title="Restablecer filtros"><RotateCcw size={17}/></Link></div>
      </form>

      {displayed.length === 0 ? <div className="p-10 text-center"><CheckCircle2 className="mx-auto text-[var(--app-success)]" size={30}/><p className="mt-3 font-semibold">{rows.length===0?'Inventario sin dispositivos':'No se encontraron registros con estos filtros'}</p><p className="mt-1 text-sm text-[var(--app-muted)]">{rows.length===0?'Registra un POS para comenzar la auditoría.':'Cambia los filtros para consultar otros registros.'}</p></div> :
        <div className="divide-y divide-[var(--app-border)]">
          <div className="hidden grid-cols-[minmax(0,1.05fr)_minmax(0,1.1fr)_minmax(0,1.8fr)_130px] gap-4 bg-[var(--app-hover)] px-5 py-3 text-xs font-semibold text-[var(--app-muted)] lg:grid"><span>Dispositivo y ubicación</span><span>Identificadores registrados</span><span>Hallazgos y recomendaciones</span><span>Acciones</span></div>
          {displayed.map(d=><article key={d.id} className="grid min-w-0 gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.1fr)_minmax(0,1.8fr)_130px]">
            <div className="min-w-0 space-y-2"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${tones[d.result]}`}><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current"/>{d.result}</span><p className="break-all font-mono text-xs font-semibold text-[var(--app-accent)]">{d.internalCode}</p><p className="text-sm font-semibold">{d.model.brand} {d.model.model}</p><p className="text-xs text-[var(--app-muted)]">{d.currentLocation.name}</p><StatusBadge status={d.status}/></div>
            <dl className="min-w-0 space-y-3 rounded-xl bg-[var(--app-inset,var(--app-hover))] p-3 lg:bg-transparent lg:p-0">
              {([['S/N',d.serialNumber],['IMEI 1',d.imei],['IMEI 2',d.imei2]] as const).map(([label,value])=><div key={label}><dt className="text-xs font-semibold text-[var(--app-muted)]">{label} {label==='S/N' && value && <span className="font-normal">· {value.length} caracteres</span>}</dt><dd className={`mt-1 break-all font-mono text-sm ${d.findings.some(f=>f.field===label)?'font-bold text-[var(--app-fg)]':''}`}>{value??'—'}</dd></div>)}
            </dl>
            <div className="min-w-0 space-y-2">
              {d.findings.length? d.findings.map((finding,i)=><div key={i} className={`rounded-xl p-3 text-sm ${tones[finding.severity]}`}><p className="flex items-start gap-2 font-semibold leading-5">{finding.severity==='INCORRECTO'?<ShieldAlert size={16}/>:<AlertTriangle size={16}/>}<span className="min-w-0 break-words">{finding.field} · {finding.message}</span></p><p className="mt-1 break-words text-xs leading-relaxed">{finding.recommendation}</p></div>):<p className="inline-flex items-center gap-2 text-sm text-[var(--app-success)]"><CheckCircle2 size={17}/> Sin hallazgos.</p>}
            </div>
            <div className="flex flex-wrap content-start gap-2 lg:flex-col"><Link href={'/inventario/'+encodeURIComponent(d.id)} className="app-secondary"><Eye size={16}/> Ver ficha</Link>{canEdit&&d.findings.length>0&&<Link href={'/inventario/'+encodeURIComponent(d.id)+'/editar?from=auditoria'} className="app-primary"><Pencil size={16}/> Corregir</Link>}</div>
          </article>)}
        </div>}
      <nav aria-label="Paginación de auditoría" className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--app-border)] p-4 sm:p-5"><span className="text-sm text-[var(--app-muted)]">Página {page} de {totalPages} · {number(filtered.length)} registros</span><div className="flex gap-2">{page>1&&<Link href={url(filters,page-1)} className="app-secondary"><ChevronLeft size={16}/> Anterior</Link>}{page<totalPages&&<Link href={url(filters,page+1)} className="app-secondary">Siguiente <ChevronRight size={16}/></Link>}</div></nav>
    </section>
    <p className="text-xs text-[var(--app-muted)]">La auditoría es de solo lectura. Los cambios se realizan únicamente desde la edición de dispositivos.</p>
  </main>;
}
