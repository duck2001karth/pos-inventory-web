import { isValidImei } from '../utils/parse-sunmi-label';

export const EXPECTED_SUNMI_SERIAL_LENGTH = 13;
const knownModels = ['V2s / T5940', 'V2 PRO / T5921'];
export type AuditResult = 'CORRECTO' | 'REVISAR' | 'INCORRECTO';
export type AuditField = 'S/N' | 'IMEI 1' | 'IMEI 2' | 'Modelo';
export type Finding = { field: AuditField; severity: Exclude<AuditResult, 'CORRECTO'>; message: string; recommendation: string };
export type AuditDevice = {
  id: string; internalCode: string; serialNumber: string | null; imei: string | null; imei2: string | null;
  status: string; createdAt: Date; model: { brand: string; model: string }; currentLocation: { name: string };
};
export type AuditRow = AuditDevice & { result: AuditResult; findings: Finding[] };

const normalize = (value: string | null) => (value ?? '').trim().toUpperCase();

export function auditDevices(devices: AuditDevice[]): AuditRow[] {
  type Occurrence = { id: string; code: string; field: AuditField };
  const serialIndex = new Map<string, Occurrence[]>();
  const imeiIndex = new Map<string, Occurrence[]>();
  for (const d of devices) {
    for (const [field, value, index] of [
      ['S/N', d.serialNumber, serialIndex],
      ['IMEI 1', d.imei, imeiIndex],
      ['IMEI 2', d.imei2, imeiIndex],
    ] as const) {
      const key = normalize(value);
      if (!key) continue;
      const entries = index.get(key) ?? [];
      entries.push({ id: d.id, code: d.internalCode, field });
      index.set(key, entries);
    }
  }
  return devices.map(d => {
    const findings: Finding[] = [];
    const add = (field: AuditField, severity: Finding['severity'], message: string, recommendation: string) => {
      findings.push({ field, severity, message, recommendation });
    };
    const duplicate = (field: AuditField, value: string | null, index: Map<string, Occurrence[]>) => {
      const others = (index.get(normalize(value)) ?? []).filter(x => x.id !== d.id);
      if (!others.length) return;
      const refs = others.slice(0, 5).map(x => `${x.code} (${x.field})`).join(', ');
      add(field, 'INCORRECTO', `Duplicado en otro registro: ${refs}${others.length > 5 ? ` y ${others.length - 5} coincidencias más` : ''}.`, 'Buscar el código indicado y cotejar las etiquetas físicas de ambos equipos.');
    };
    const serial = d.serialNumber ?? '';
    const knownSunmi = normalize(d.model.brand) === 'SUNMI' && knownModels.includes(d.model.model);
    if (!knownSunmi) add('Modelo', 'REVISAR', 'Modelo o marca sin criterio de longitud configurado.', 'Confirmar el modelo físico antes de aplicar una regla de longitud.');
    if (!serial.trim()) {
      add('S/N', 'REVISAR', 'Número de serie ausente.', 'Leer el S/N completo de la etiqueta física o ajustes del dispositivo.');
    } else {
      if (!/^[A-Z0-9-]{6,100}$/.test(serial)) add('S/N', 'INCORRECTO', 'Formato inválido: caracteres no admitidos o longitud fuera del rango 6–100.', 'Comparar el valor original; corregir únicamente con la etiqueta física.');
      if (knownSunmi && serial.length !== EXPECTED_SUNMI_SERIAL_LENGTH) {
        const delta = serial.length - EXPECTED_SUNMI_SERIAL_LENGTH;
        add('S/N', 'REVISAR', `Tiene ${serial.length} caracteres; se esperan 13 (${Math.abs(delta)} ${delta > 0 ? 'de más' : 'de menos'}).`, 'Verificar el S/N en el POS; no completar ni recortar automáticamente.');
      }
      if (knownSunmi && serial.includes('-')) add('S/N', 'REVISAR', 'Contiene guion; los ejemplos de referencia son alfanuméricos.', 'Confirmar si el guion pertenece al número de serie original.');
      duplicate('S/N', serial, serialIndex);
      if (normalize(serial) === normalize(d.imei) || normalize(serial) === normalize(d.imei2)) {
        add('S/N', 'REVISAR', 'Coincide con un IMEI del mismo dispositivo.', 'Verificar si se copió el IMEI en el campo S/N.');
      }
    }
    const checkImei = (field: 'IMEI 1' | 'IMEI 2', value: string | null, required: boolean) => {
      if (!value?.trim()) {
        if (required) add(field, 'REVISAR', `${field} obligatorio ausente.`, 'Leer el identificador completo del equipo.');
        return;
      }
      if (!/^\d{15}$/.test(value)) add(field, 'INCORRECTO', `Formato inválido: debe tener 15 dígitos numéricos (valor de ${value.length} caracteres).`, 'Comparar los 15 dígitos con el dispositivo.');
      else if (!isValidImei(value)) add(field, 'INCORRECTO', 'No supera la comprobación del dígito de control Luhn.', 'Revisar todos los dígitos, especialmente el dígito de control.');
      duplicate(field, value, imeiIndex);
    };
    checkImei('IMEI 1', d.imei, true);
    checkImei('IMEI 2', d.imei2, d.model.model === 'V2s / T5940');
    if (normalize(d.imei) && normalize(d.imei) === normalize(d.imei2)) {
      add('IMEI 2', 'INCORRECTO', 'Coincide con IMEI 1 del mismo dispositivo.', 'Confirmar que se registraron los dos IMEI distintos.');
    }
    const result: AuditResult = findings.some(f => f.severity === 'INCORRECTO') ? 'INCORRECTO' : findings.length ? 'REVISAR' : 'CORRECTO';
    return { ...d, findings, result };
  });
}

export function auditSummary(rows: AuditRow[]) {
  const summary = { total: rows.length, CORRECTO: 0, REVISAR: 0, INCORRECTO: 0 };
  for (const row of rows) summary[row.result]++;
  return summary;
}

export type AuditFilters = { result: AuditResult | 'all' | 'issues'; q: string; field: AuditField | '' };
export function parseAuditFilters(params: Record<string, string | string[] | undefined>, defaultResult: AuditFilters['result'] = 'issues'): AuditFilters {
  const get = (key: string) => {
    const raw = params[key];
    return (Array.isArray(raw) ? raw[0] ?? '' : raw ?? '').trim();
  };
  const result = get('result');
  const field = get('field');
  return {
    result: ['all', 'issues', 'CORRECTO', 'REVISAR', 'INCORRECTO'].includes(result) ? result as AuditFilters['result'] : defaultResult,
    q: get('q').slice(0, 100),
    field: ['S/N', 'IMEI 1', 'IMEI 2', 'Modelo'].includes(field) ? field as AuditField : '',
  };
}
export function filterAuditRows(rows: AuditRow[], filters: AuditFilters) {
  const q = filters.q.toLocaleLowerCase();
  const priority: Record<AuditResult, number> = { INCORRECTO: 0, REVISAR: 1, CORRECTO: 2 };
  return rows.filter(d => {
    if (filters.result === 'issues' && d.result === 'CORRECTO') return false;
    if (filters.result !== 'all' && filters.result !== 'issues' && d.result !== filters.result) return false;
    if (filters.field && !d.findings.some(f => f.field === filters.field)) return false;
    return !q || [d.internalCode, d.serialNumber, d.imei, d.imei2, d.model.brand, d.model.model, d.currentLocation.name, ...d.findings.map(f => f.message)].some(v => v?.toLocaleLowerCase().includes(q));
  }).sort((a,b) => priority[a.result] - priority[b.result] || b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id));
}
export function auditParams(filters: AuditFilters, page?: number) {
  const params = new URLSearchParams({ result: filters.result });
  if (filters.q) params.set('q', filters.q);
  if (filters.field) params.set('field', filters.field);
  if (page && page > 1) params.set('page', String(page));
  return params.toString();
}
