import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditDevices, auditSummary, filterAuditRows, parseAuditFilters, type AuditDevice } from '../lib/services/quality-audit';
import { isValidImei } from '../lib/utils/parse-sunmi-label';

// Synthetic fixtures only. Do not include identifiers from the live inventory.
function testImei(prefix: string) {
  for(let i=0;i<10;i++) if(isValidImei(prefix+i)) return prefix+i;
  throw new Error('Invalid test fixture');
}
const imei1=testImei('00000000000001');
const imei2=testImei('00000000000002');
const device=(overrides: Partial<AuditDevice> = {}): AuditDevice => ({
  id:'a', internalCode:'TEST-001', serialNumber:'V00000AB00001', imei:imei1, imei2:null,
  status:'IN_STOCK', createdAt:new Date('2026-01-01'), model:{brand:'SUNMI',model:'V2 PRO / T5921'},
  currentLocation:{name:'Almacén de prueba'}, ...overrides,
});

test('13-character SUNMI alphanumeric serial passes; second IMEI optional for V2 PRO',()=>{
  const [row]=auditDevices([device()]);
  assert.equal(row.result,'CORRECTO');
  assert.equal(row.serialNumber?.length,13);
});
test('short/long serials generate specific warnings without changing the original',()=>{
  const short='V00000AB0000';
  const long='V00000AB000010';
  for(const [serial,direction] of [[short,'de menos'],[long,'de más']]){
    const [row]=auditDevices([device({serialNumber:serial})]);
    assert.equal(row.result,'REVISAR');
    assert.equal(row.serialNumber,serial);
    assert.match(row.findings[0].message,new RegExp(direction));
    assert.match(row.findings[0].recommendation,/no completar ni recortar/);
  }
});
test('invalid serial syntax is incorrect and unknown model is reviewed rather than imposing length',()=>{
  assert.equal(auditDevices([device({serialNumber:'V00000 A00001'})])[0].result,'INCORRECTO');
  const [unknown]=auditDevices([device({serialNumber:'ABC1234567',model:{brand:'OTHER',model:'Otro'}})]);
  assert.equal(unknown.result,'REVISAR');
  assert.ok(unknown.findings.every(f=>f.field==='Modelo'));
});
test('IMEI format and checksum errors are diagnosed separately',()=>{
  const [format]=auditDevices([device({imei:'1234AB'})]);
  const bad=imei1.slice(0,-1)+((Number(imei1.at(-1))+1)%10);
  const [checksum]=auditDevices([device({imei:bad})]);
  assert.match(format.findings[0].message,/15 dígitos/);
  assert.match(checksum.findings[0].message,/Luhn/);
  assert.equal(format.result,'INCORRECTO');
  assert.equal(checksum.result,'INCORRECTO');
});
test('V2s requires IMEI 2; same device identical IMEIs are incorrect',()=>{
  assert.equal(auditDevices([device({model:{brand:'SUNMI',model:'V2s / T5940'}})])[0].result,'REVISAR');
  assert.equal(auditDevices([device({imei2:imei1})])[0].result,'INCORRECTO');
  assert.equal(auditDevices([device({imei2,model:{brand:'SUNMI',model:'V2s / T5940'}})])[0].result,'CORRECTO');
});
test('serial duplicate and IMEI cross-field duplicate identify the other device',()=>{
  const a=device({imei:imei1});
  const b=device({id:'b',internalCode:'TEST-002',serialNumber:a.serialNumber,imei:imei2,imei2:imei1});
  const rows=auditDevices([a,b]);
  assert.equal(rows[0].result,'INCORRECTO');
  assert.match(rows[0].findings.find(f=>f.field==='IMEI 1')!.message,/TEST-002 \(IMEI 2\)/);
  assert.match(rows[1].findings.find(f=>f.field==='IMEI 2')!.message,/TEST-001 \(IMEI 1\)/);
  assert.equal(auditSummary(rows).INCORRECTO,2);
  assert.equal(filterAuditRows(rows,parseAuditFilters({q:'TEST-002',field:'IMEI 2',result:'issues'})).length,1);
});
test('summary and filtering separate clean, review and incorrect records',()=>{
  const rows=auditDevices([device(),device({id:'b',internalCode:'B',serialNumber:'',imei:imei2}),device({id:'c',internalCode:'C',serialNumber:'BAD!',imei:null})]);
  assert.deepEqual(auditSummary(rows),{total:3,CORRECTO:1,REVISAR:1,INCORRECTO:1});
  assert.deepEqual(filterAuditRows(rows,parseAuditFilters({})).map(r=>r.result),['INCORRECTO','REVISAR']);
  assert.equal(filterAuditRows(rows,parseAuditFilters({result:'CORRECTO'})).length,1);
});
