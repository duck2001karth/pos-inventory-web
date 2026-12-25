import assert from 'node:assert/strict';
import test from 'node:test';
import { activeNavigationGroup, activeNavigationItem, navigationGroups, navigationItems, visibleNavigationGroups } from '../components/layout/navigation';

test('menu groups preserve original destinations and add no duplicate links',()=>{
  assert.equal(navigationGroups.length,4);
  const routes=navigationItems.map(i=>i.href);
  assert.equal(new Set(routes).size,routes.length);
  assert.deepEqual(new Set(routes),new Set(['/dashboard','/inventario','/inventario/registrar','/inventario/escaner','/etiquetas-qr','/inventario-fisico','/movimientos','/transferencias-masivas','/asignaciones','/reportes','/auditoria-calidad','/almacenes','/usuarios','/auditoria-usuarios','/notificaciones']));
});
test('the most specific inventory route is selected',()=>{
  assert.equal(activeNavigationItem('/inventario/registrar/lotes')?.href,'/inventario/registrar');
  assert.equal(activeNavigationItem('/inventario/escaner')?.href,'/inventario/escaner');
  assert.equal(activeNavigationItem('/inventario/device123/editar')?.href,'/inventario');
  assert.equal(activeNavigationGroup('/inventario-fisico/count123'),'inventory');
});
test('movement-related routes open the movements group',()=>{
  for(const path of ['/movimientos/nuevo','/movimientos/eliminados','/transferencias-masivas','/asignaciones/activas'])assert.equal(activeNavigationGroup(path),'movements');
});
test('notifications and dashboard have no expanded group',()=>{
  assert.equal(activeNavigationGroup('/dashboard'),null);
  assert.equal(activeNavigationGroup('/notificaciones'),null);
  assert.equal(activeNavigationItem('/notificaciones')?.label,'Notificaciones');
});
test('admin-only destinations remain hidden for other roles',()=>{
  for(const role of [null,'VIEWER','OPERATOR','INVENTORY_MANAGER']){
    const admin=visibleNavigationGroups(role).find(g=>g.id==='administration');
    assert.deepEqual(admin?.items.map(i=>i.href),['/almacenes']);
  }
  assert.equal(visibleNavigationGroups('ADMIN').find(g=>g.id==='administration')?.items.length,3);
});
