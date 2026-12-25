import { z } from 'zod';

export const canDeleteDevice = (role: string | null | undefined) => role === 'ADMIN';
export const canDeleteStatus = (status: string) => status === 'IN_STOCK' || status === 'RETIRED';
export const transferInput = z.object({
  deviceId: z.string().min(1).max(100),
  toLocationId: z.string().min(1).max(100),
  fromLocationId: z.string().min(1).max(100),
  expectedUpdatedAt: z.iso.datetime(),
  reference: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
}).strict();
export const deletionInput = z.object({
  confirmation: z.string().trim().min(1).max(100),
  reason: z.string().trim().min(10).max(500),
  expectedUpdatedAt: z.iso.datetime(),
}).strict();

export function transferIssue(device: { status: string; currentLocationId: string; updatedAt: Date }, input: z.infer<typeof transferInput>) {
  if (device.status !== 'IN_STOCK') return 'Solo se pueden transferir equipos en almacén.';
  if (device.currentLocationId !== input.fromLocationId || device.updatedAt.toISOString() !== input.expectedUpdatedAt) return 'El POS cambió desde que abriste el formulario. Actualiza la página y verifica el origen.';
  if (device.currentLocationId === input.toLocationId) return 'Selecciona un almacén diferente al actual.';
  return null;
}

export function deletionIssue(device: { status: string; internalCode: string; updatedAt: Date }, input: z.infer<typeof deletionInput>) {
  if (!canDeleteStatus(device.status)) return 'Solo se pueden eliminar POS en almacén o retirados. Revisa primero su estado.';
  if (device.updatedAt.toISOString() !== input.expectedUpdatedAt) return 'El POS cambió. Actualiza la ficha antes de eliminarlo.';
  if (device.internalCode !== input.confirmation) return 'El código de confirmación no coincide.';
  return null;
}

export function inventoryOperationError(error: unknown): { message: string; status: number } {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  if (code === 'P2034' || code === 'P2025' || code === 'P2003') return { message: 'El inventario cambió durante la operación. Actualiza y vuelve a intentarlo.', status: 409 };
  if (code === 'P2028' || code === 'P2024' || code === 'P1001' || code === 'P1002') return { message: 'La base de datos tardó demasiado en responder. Comprueba el historial antes de reintentar.', status: 503 };
  return { message: 'No se pudo completar la operación. Consulta el historial y los registros del servidor.', status: 500 };
}
