import assert from 'node:assert/strict';
import test from 'node:test';
import { BinaryBitmap, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from '@zxing/library';
import { auditChanges, canViewUserAudit, redactAudit } from '../lib/services/user-audit';
import { buildAlerts, localDay, withReadState, type AlertInput } from '../lib/services/notifications';
import { parseLabelIds, qrMatrix, qrPath } from '../lib/services/qr-label';

test('user audit is restricted to administrators',()=>{
  assert.equal(canViewUserAudit('ADMIN'),true);
  for(const r of ['VIEWER','OPERATOR','INVENTORY_MANAGER',null])assert.equal(canViewUserAudit(r),false);
});
test('audit redacts secrets recursively and keeps the password change flag',()=>{
  assert.deepEqual(redactAudit({password:'plain',nested:[{token:'abc',imei:'123'}],passwordChanged:true}),{password:'[oculto]',nested:[{token:'[oculto]',imei:'123'}],passwordChanged:true});
});
test('audit change comparison does not treat old partial data as deleted',()=>{
  assert.deepEqual(auditChanges({before:{name:'A',email:'a@b.com'},after:{name:'B'}}),[{field:'name',before:'A',after:'B'}]);
});
const input:AlertInput={locations:[{id:'a',name:'A',stock:0},{id:'b',name:'B',stock:5},{id:'c',name:'C',stock:6}],incomplete:2,oldRepair:1,lost:1,oldAssignments:1,openCounts:1,countExceptions:1};
test('alert thresholds and severity order',()=>{
  const alerts=buildAlerts(input,'2026-12-25');
  assert.equal(alerts.length,8);
  assert.equal(alerts.filter(a=>a.category==='stock').length,2);
  assert.equal(alerts[0].level,'danger');
  assert.ok(alerts.some(a=>a.category==='stock'&&a.count===0&&a.level==='danger'));
});
test('read receipts are scoped to keys, with new alerts the next day',()=>{
  const alerts=buildAlerts(input,'2026-12-25');
  assert.equal(withReadState(alerts,[alerts[0].key]).filter(a=>a.read).length,1);
  assert.equal(withReadState(alerts,[]).filter(a=>a.read).length,0);
  assert.equal(withReadState(buildAlerts(input,'2026-12-26'),[alerts[0].key]).filter(a=>a.read).length,0);
  assert.equal(localDay(new Date('2026-12-26T02:00:00Z')),'2026-12-25');
});
test('label IDs deduplicate, reject invalid strings and enforce max 60',()=>{
  assert.deepEqual(parseLabelIds('a,b,a'),['a','b']);
  assert.equal(parseLabelIds(''),null);
  assert.equal(parseLabelIds('<script>'),null);
  assert.equal(parseLabelIds(Array.from({length:61},(_,i)=>'id'+i).join(',')),null);
});
test('actual QR matrix decodes to the original POS internal code',()=>{
  const code='POS-88AFD2A2-54A9-4B9B-9EA1-54C71B2E3FB8',matrix=qrMatrix(code),scale=6,w=matrix.getWidth()*scale,h=matrix.getHeight()*scale;
  const pixels=new Uint8ClampedArray(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)pixels[y*w+x]=matrix.get(Math.floor(x/scale),Math.floor(y/scale))?0:255;
  const bitmap=new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels,w,h)));
  assert.equal(new QRCodeReader().decode(bitmap).getText(),code);
  assert.ok(qrPath(code).path.startsWith('M'));
});
