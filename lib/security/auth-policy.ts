import { z } from 'zod';

export type AppRole = 'ADMIN' | 'INVENTORY_MANAGER' | 'OPERATOR' | 'VIEWER';
export type Permission =
  | 'inventory:read' | 'inventory:create' | 'inventory:update'
  | 'inventory:retire' | 'inventory:move' | 'reports:read'
  | 'reports:export' | 'users:manage' | 'settings:manage';

const rolePermissions: Record<AppRole, readonly Permission[]> = {
  ADMIN: ['inventory:read', 'inventory:create', 'inventory:update', 'inventory:retire', 'inventory:move', 'reports:read', 'reports:export', 'users:manage', 'settings:manage'],
  INVENTORY_MANAGER: ['inventory:read', 'inventory:create', 'inventory:update', 'inventory:retire', 'inventory:move', 'reports:read', 'reports:export'],
  OPERATOR: ['inventory:read', 'inventory:create', 'inventory:move', 'reports:read'],
  VIEWER: ['inventory:read', 'reports:read'],
};

export function hasPermission(role: string | null | undefined, permission: Permission): boolean {
  return Boolean(role && role in rolePermissions && rolePermissions[role as AppRole].includes(permission));
}
export function canAccessPosControl(role: string | null | undefined): boolean {
  return role === 'ADMIN' || role === 'INVENTORY_MANAGER' || role === 'OPERATOR' || role === 'VIEWER';
}
export function canRegisterDevice(role: string | null | undefined): boolean {
  return hasPermission(role, 'inventory:create');
}

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase().max(254),
  password: z.string().min(1).max(256),
}).strict();

export function isAllowedOrigin(origin: string | null, requestUrl: string): boolean {
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(requestUrl).origin; }
  catch { return false; }
}
