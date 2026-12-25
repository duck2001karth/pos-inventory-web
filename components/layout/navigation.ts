import type { LucideIcon } from 'lucide-react';
import { ArrowLeftRight, Camera, ChartNoAxesCombined, LayoutDashboard, Package, ScanLine, ShieldCheck, Warehouse, ClipboardCheck, ListChecks, UsersRound, Boxes, Bell, QrCode, History } from 'lucide-react';

export type NavigationItem = { label: string; href: string; icon: LucideIcon; enabled: boolean; adminOnly?:boolean };
export type NavigationGroup = { title: string; items: NavigationItem[] };

export const navigationGroups: NavigationGroup[] = [
  { title: 'General', items: [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, enabled: true },
    { label: 'Inventario', href: '/inventario', icon: Package, enabled: true },
    { label: 'Reportes', href: '/reportes', icon: ChartNoAxesCombined, enabled: true },
    { label: 'Auditoría de calidad', href: '/auditoria-calidad', icon: ClipboardCheck, enabled: true },
    { label: 'Notificaciones', href: '/notificaciones', icon: Bell, enabled: true },
  ] },
  { title: 'Operaciones', items: [
    { label: 'Registrar POS', href: '/inventario/registrar', icon: Camera, enabled: true },
    { label: 'Lector QR / Barras', href: '/inventario/escaner', icon: ScanLine, enabled: true },
    { label: 'Etiquetas QR', href: '/etiquetas-qr', icon: QrCode, enabled: true },
    { label: 'Movimientos', href: '/movimientos', icon: ArrowLeftRight, enabled: true },
    { label: 'Transferencias masivas', href: '/transferencias-masivas', icon: Boxes, enabled: true },
    { label: 'Inventario físico', href: '/inventario-fisico', icon: ListChecks, enabled: true },
    { label: 'Asignaciones y devoluciones', href: '/asignaciones', icon: UsersRound, enabled: true },
  ] },
  { title: 'Administración', items: [
    { label: 'Almacenes', href: '/almacenes', icon: Warehouse, enabled: true },
    { label: 'Usuarios', href: '/usuarios', icon: ShieldCheck, enabled: true, adminOnly:true },
    { label: 'Auditoría de usuarios', href: '/auditoria-usuarios', icon: History, enabled: true, adminOnly:true },
  ] },
];

export function isNavigationActive(pathname: string, href: string): boolean {
  if (href === '/inventario') return pathname === href || (
    pathname.startsWith('/inventario/') && !pathname.startsWith('/inventario/registrar') && !pathname.startsWith('/inventario/escaner')
  );
  return pathname === href || pathname.startsWith(`${href}/`);
}
