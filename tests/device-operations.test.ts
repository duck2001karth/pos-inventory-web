import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canDeleteDevice, canDeleteStatus, deletionInput, deletionIssue, transferInput, transferIssue, inventoryOperationError } from '../lib/services/device-operations';

const updatedAt=new Date('2026-12-25T15:00:00Z');
const device={status:'IN_STOCK', currentLocationId:'a', updatedAt, internalCode:'POS-EXAMPLE'};
const transfer={deviceId:'d', fromLocationId:'a', toLocationId:'b', expectedUpdatedAt:updatedAt.toISOString(), reference:'T-01'};
const deletion={confirmation:device.internalCode, reason:'Registro duplicado de prueba', expectedUpdatedAt:updatedAt.toISOString()};
test('only the admin can delete permanently',()=>{
  assert.equal(canDeleteDevice('ADMIN'),true);
  for(const role of ['INVENTORY_MANAGER','OPERATOR','VIEWER',null,undefined]) assert.equal(canDeleteDevice(role),false);
});
test('deletion is allowed only in stock or retired',()=>{
  assert.equal(canDeleteStatus('IN_STOCK'),true);assert.equal(canDeleteStatus('RETIRED'),true);
  for(const status of ['ASSIGNED','IN_TRANSIT','LOST','IN_REPAIR'])assert.equal(canDeleteStatus(status),false);
});
test('deletion needs an exact code, reason and current record version',()=>{
  assert.equal(deletionInput.safeParse(deletion).success,true);
  assert.equal(deletionInput.safeParse({...deletion,reason:'   error '}).success,false);
  assert.equal(deletionIssue(device,deletion),null);
  assert.ok(deletionIssue(device,{...deletion,confirmation:'OTHER'}));
  assert.ok(deletionIssue({...device,status:'ASSIGNED'},deletion));
  assert.ok(deletionIssue({...device,updatedAt:new Date(updatedAt.getTime()+1)},deletion));
});
test('transfer requires origin and version and validates payload',()=>{
  assert.equal(transferInput.safeParse(transfer).success,true);
  assert.equal(transferInput.safeParse({...transfer,fromLocationId:undefined}).success,false);
  assert.equal(transferInput.safeParse({...transfer,expectedUpdatedAt:'wrong'}).success,false);
});
test('transfers reject same destination, stale origin or version and wrong status',()=>{
  assert.equal(transferIssue(device,transfer),null);
  assert.ok(transferIssue(device,{...transfer,toLocationId:'a'}));
  assert.ok(transferIssue({...device,currentLocationId:'c'},transfer));
  assert.ok(transferIssue({...device,updatedAt:new Date(updatedAt.getTime()+1)},transfer));
  assert.ok(transferIssue({...device,status:'RETIRED'},transfer));
});
test('database conflicts and timeouts are distinguished',()=>{
  assert.equal(inventoryOperationError({code:'P2034'}).status,409);
  assert.equal(inventoryOperationError({code:'P2028'}).status,503);
  assert.equal(inventoryOperationError(new Error('sensitive')).status,500);
  assert.ok(!inventoryOperationError(new Error('sensitive')).message.includes('sensitive'));
});
