import { NextResponse } from 'next/server';
import { getCurrentUser, isSameOrigin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { canDeleteDevice, deletionInput, deletionIssue, inventoryOperationError } from '@/lib/services/device-operations';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return fail('Origen no autorizado', 403);
  const user = await getCurrentUser();
  if (!user) return fail('No autenticado', 401);
  if (!canDeleteDevice(user.role)) return fail('Solo el administrador puede eliminar un POS', 403);
  const { id } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return fail('JSON inválido', 400); }
  const input = deletionInput.safeParse(body);
  if (!input.success) return fail('Escribe el código completo y un motivo de entre 10 y 500 caracteres.', 400);
  try {
    const result = await prisma.$transaction(async tx => {
      const device = await tx.device.findUnique({
        where: { id },
        include: { model: { select: { brand: true, model: true } }, currentLocation: { select: { name: true, code: true } } },
      });
      if (!device) return { status: 'missing' as const };
      const issue = deletionIssue(device, input.data);
      if (issue) return { status: 'invalid' as const, issue };
      const movements = await tx.inventoryMovement.findMany({
        where: { deviceId: id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: { actor: { select: { name: true } }, fromLocation: { select: { name: true, code: true } }, toLocation: { select: { name: true, code: true } } },
      });
      // The existing FK is restrictive. Preserve a full snapshot before removing
      // dependent records; everything commits or rolls back as a unit.
      await tx.auditLog.create({ data: {
        action: 'DELETE', entityType: 'DeviceDeletion', entityId: id, actorId: user.id,
        details: { strategy: 'permanent-with-archive', reason: input.data.reason,
          device: { ...device, assignedAt: device.assignedAt?.toISOString()??null, createdAt: device.createdAt.toISOString(), updatedAt: device.updatedAt.toISOString() },
          movements: movements.map(m => ({ ...m, createdAt: m.createdAt.toISOString() })),
          movementCount: movements.length },
      } });
      await tx.inventoryMovement.deleteMany({ where: { deviceId: id } });
      await tx.device.delete({ where: { id, updatedAt: device.updatedAt } });
      return { status: 'ok' as const };
    }, { isolationLevel: 'Serializable', maxWait: 5000, timeout: 20000 });
    if (result.status === 'missing') return fail('Dispositivo no encontrado', 404);
    if (result.status === 'invalid') return fail(result.issue, 409);
    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error eliminando POS:', error);
    const result = inventoryOperationError(error);
    return fail(result.message, result.status);
  }
}
