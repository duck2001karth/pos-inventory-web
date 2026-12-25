import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeftRight, Camera, ChartNoAxesCombined, LayoutDashboard, Package,
  ScanLine, ShieldCheck, Warehouse, ClipboardCheck, ListChecks, UsersRound,
  Boxes, Bell, QrCode, History, Settings2,
} from 'lucide-react';

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  adminOnly?: boolean;
};

export type NavigationGroup = {
  id: string;
  title: string;
  icon: LucideIcon;
  items: NavigationItem[];
};

export const dashboardItem: NavigationItem = {
  label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard,
};

// Notifications already have a dedicated button in the header.
export const notificationsItem: NavigationItem = {
  label: 'Notificaciones', href: '/notificaciones', icon: Bell,
};

export const navigationGroups: NavigationGroup[] = [
  {
    id: 'inventory', title: 'Inventario', icon: Package, items: [
      { label: 'Existencias de POS', href: '/inventario', icon: Package },
      { label: 'Registrar POS', href: '/inventario/registrar', icon: Camera },
      { label: 'Inventario físico', href: '/inventario-fisico', icon: ListChecks },
      { label: 'Lector QR / Barras', href: '/inventario/escaner', icon: ScanLine },
      { label: 'Etiquetas QR', href: '/etiquetas-qr', icon: QrCode },
    ],
  },
  {
    id: 'movements', title: 'Movimientos', icon: ArrowLeftRight, items: [
      { label: 'Historial y nueva transferencia', href: '/movimientos', icon: ArrowLeftRight },
      { label: 'Transferencias masivas', href: '/transferencias-masivas', icon: Boxes },
      { label: 'Asignaciones y devoluciones', href: '/asignaciones', icon: UsersRound },
    ],
  },
  {
    id: 'reports', title: 'Reportes y calidad', icon: ChartNoAxesCombined, items: [
      { label: 'Reportes', href: '/reportes', icon: ChartNoAxesCombined },
      { label: 'Auditoría de calidad', href: '/auditoria-calidad', icon: ClipboardCheck },
    ],
  },
  {
    id: 'administration', title: 'Administración', icon: Settings2, items: [
      { label: 'Almacenes', href: '/almacenes', icon: Warehouse },
      { label: 'Usuarios', href: '/usuarios', icon: ShieldCheck, adminOnly: true },
      { label: 'Auditoría de usuarios', href: '/auditoria-usuarios', icon: History, adminOnly: true },
    ],
  },
];

export const navigationItems = [
  dashboardItem, notificationsItem, ...navigationGroups.flatMap(group => group.items),
];

export function isNavigationActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + '/');
}

export function activeNavigationItem(pathname: string): NavigationItem | undefined {
  // Prefer the most specific route, e.g. /inventario/registrar over /inventario.
  return navigationItems
    .filter(item => isNavigationActive(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

export function activeNavigationGroup(pathname: string): string | null {
  const item = activeNavigationItem(pathname);
  return navigationGroups.find(group => group.items.some(i => i.href === item?.href))?.id ?? null;
}

export function visibleNavigationGroups(role: string | null) {
  return navigationGroups.map(group => ({
    ...group,
    items: group.items.filter(item => !item.adminOnly || role === 'ADMIN'),
  })).filter(group => group.items.length > 0);
}
