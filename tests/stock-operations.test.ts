import {test} from 'node:test';
import assert from 'node:assert/strict';
import {codeIndex,editAssignmentIssue,operationInput,operationIssue,splitCodes,type DeviceSnapshot} from '../lib/services/stock-operations';
import {countActionInput,countSummary,reconcileReadings,stockChanges} from '../lib/services/physical-count';
const time='2026-12-25T15:00:00.000Z';
const later='2026-12-25T16:00:00.000Z';
function device(id:string,props:Partial<DeviceSnapshot>={}):DeviceSnapshot{
  return {id,internalCode:'POS-'+id,serialNumber:'SN-'+id,imei:'IMEI-'+id,imei2:null,status:'IN_STOCK',currentLocationId:'A',location:'Almacén A',model:'SUNMI V2s',assignedTo:null,assignmentReference:null,updatedAt:time,...props};
}
const a=device('1'),b=device('2'),c=device('3',{currentLocationId:'B',location:'Almacén B'});
const selection=(d:DeviceSnapshot)=>({id:d.id,expectedUpdatedAt:d.updatedAt,fromLocationId:d.currentLocationId});
test('batch transfer must have 1–100 distinct POS from the same warehouse and destination',()=>{
  const base={mode:'TRANSFER',destinationId:'B',devices:[selection(a),selection(b)]};
  assert.ok(operationInput.safeParse(base).success);
  assert.equal(operationInput.safeParse({...base,devices:[]}).success,false);
  assert.equal(operationInput.safeParse({...base,devices:[selection(a),selection(a)]}).success,false);
  assert.equal(operationInput.safeParse({...base,devices:[selection(a),selection(c)]}).success,false);
  assert.equal(operationInput.safeParse({...base,destinationId:undefined}).success,false);
  assert.equal(operationInput.safeParse({...base,devices:Array.from({length:101},(_,i)=>selection(device(String(i))))}).success,false);
});
test('stale, missing, already assigned, same destination and relocated devices reject transfer',()=>{
  assert.equal(operationIssue('TRANSFER',a,selection(a),'B'),null);
  assert.ok(operationIssue('TRANSFER',undefined,selection(a),'B'));
  assert.ok(operationIssue('TRANSFER',a,selection(a),'A'));
  assert.ok(operationIssue('TRANSFER',{...a,updatedAt:later},selection(a),'B'));
  assert.ok(operationIssue('TRANSFER',{...a,currentLocationId:'B'},selection(a),'C'));
  assert.ok(operationIssue('TRANSFER',{...a,status:'ASSIGNED'},selection(a),'B'));
});
test('assignment requires recipient; return requires assigned status and condition; repair must have notes',()=>{
  assert.ok(operationInput.safeParse({mode:'ASSIGNMENT',devices:[selection(a)],recipient:'Comercio X'}).success);
  assert.equal(operationInput.safeParse({mode:'ASSIGNMENT',devices:[selection(a)],recipient:'  '}).success,false);
  const assigned={...a,status:'ASSIGNED',assignedTo:'Comercio X'};
  assert.equal(operationIssue('RETURN',assigned,selection(assigned),'A'),null);
  assert.ok(operationIssue('RETURN',a,selection(a),'A'));
  const returned={mode:'RETURN',devices:[selection(assigned)],destinationId:'A',returnStatus:'IN_REPAIR'};
  assert.equal(operationInput.safeParse(returned).success,false);
  assert.ok(operationInput.safeParse({...returned,notes:'Pantalla dañada'}).success);
});
test('normal edit cannot bypass assignment or return',()=>{
  assert.ok(editAssignmentIssue(a,{status:'ASSIGNED'}));
  assert.equal(editAssignmentIssue(a,{status:'IN_REPAIR'}),null);
  const assigned={...a,status:'ASSIGNED',assignedTo:'Comercio X'};
  assert.ok(editAssignmentIssue(assigned,{status:'IN_STOCK'}));
  assert.ok(editAssignmentIssue(assigned,{currentLocationId:'B'}));
  assert.equal(editAssignmentIssue(assigned,{status:'ASSIGNED',currentLocationId:'A'}),null);
});
test('paste and code index preserve leading zeros and resolve aliases',()=>{
  assert.deepEqual(splitCodes(' 001\nabc, DEF; 012 '),['001','ABC','DEF','012']);
  const index=codeIndex([a,{...b,imei2:a.imei}]);
  assert.equal(index.get('SN-1')?.size,1);
  assert.equal(index.get('IMEI-1')?.size,2);
});
test('physical count counts each device only once across aliases and lists missing, extra, unknown',()=>{
  const result=reconcileReadings([a,b],[a,c],[],['SN-1','IMEI-1','POS-3','UNKNOWN','UNKNOWN'],'Operador',time);
  assert.deepEqual(result.results.map(r=>r.kind),['MATCHED','DUPLICATE','EXTRA','UNKNOWN','DUPLICATE']);
  const summary=countSummary([a,b],result.readings);
  assert.equal(summary.verified,1);assert.equal(summary.missing,1);assert.equal(summary.extra,1);assert.equal(summary.unknown,1);assert.equal(summary.missingRows[0].id,b.id);
});
test('physical count rejects ambiguous same code across devices, including identifier reuse after start',()=>{
  const ambiguous={...c,serialNumber:a.serialNumber};
  const result=reconcileReadings([a,b],[ambiguous],[],['SN-1'],'Operador',time);
  assert.equal(result.readings[0].kind,'AMBIGUOUS');
  assert.equal(countSummary([a,b],result.readings).verified,0);
});
test('persisted readings survive another batch and removal restores missing status',()=>{
  const first=reconcileReadings([a,b],[a],[],['SN-1'],'Operador',time);
  const second=reconcileReadings([a,b],[a,b],first.readings,['IMEI-1','SN-2'],'Otro',later);
  assert.equal(second.results[0].kind,'DUPLICATE');assert.equal(countSummary([a,b],second.readings).verified,2);
  assert.equal(countSummary([a,b],second.readings.filter(r=>r.device?.id!==a.id)).missing,1);
});
test('closing comparison detects removed, new and modified stock, and requires a valid revision',()=>{
  const changes=stockChanges([a,b],[{...a,updatedAt:later},c]);
  assert.deepEqual(changes.map(x=>x.kind),['EDITED','REMOVED','ADDED']);
  assert.equal(countActionInput.safeParse({action:'close',revision:-1}).success,false);
  assert.equal(countActionInput.safeParse({action:'cancel',revision:1,notes:''}).success,false);
  assert.ok(countActionInput.safeParse({action:'scan',revision:1,codes:['SN-1']}).success);
});

test('an unknown scanned code is not counted twice if the database changes during counting',()=>{
  const first=reconcileReadings([a],[],[],['NEW-CODE'],'Operador',time);
  const newDevice=device('3',{serialNumber:'NEW-CODE'});
  const next=reconcileReadings([a],[newDevice],first.readings,['NEW-CODE'],'Otro',later);
  assert.equal(next.results[0].kind,'DUPLICATE');
  assert.equal(next.readings.length,1);
});
