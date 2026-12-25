import { NextResponse } from 'next/server';
import { transferInput, transferIssue, inventoryOperationError } from '@/lib/services/device-operations';
import { getCurrentUser, isSameOrigin, canMoveDevices } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail('Origen no autorizado', 403);
  const user = await getCurrentUser();
  if (!user) return fail('No autenticado', 401);
  if (!canMoveDevices(user.role)) return fail('No tienes permisos para transferir equipos', 403);
  let body: unknown;
  try { body = await request.json(); } catch { return fail('JSON inválido', 400); }
  const parsed = transferInput.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Datos inválidos', 400);
  const { deviceId, toLocationId, reference, notes } = parsed.data;
  try {
    const result = await prisma.$transaction(async tx => {
      const device = await tx.device.findUnique({ where: { id: deviceId }, select: { id: true, status: true, currentLocationId: true, internalCode: true, serialNumber:true, currentLocation:{select:{name:true}}, updatedAt: true } });
      if (!device) return { status: 'not_found' as const };
      const issue = transferIssue(device, parsed.data);
      if (issue) return { status: 'invalid' as const, issue };
      const destination = await tx.location.findFirst({ where: { id: toLocationId, isActive: true }, select: { id: true, code: true, name:true } });
      if (!destination) return { status: 'invalid_location' as const };
      // Cambio condicional: si otro proceso movió el equipo, abortamos sin crear registros.
      const updated = await tx.device.updateMany({
        where: { id: deviceId, currentLocationId: device.currentLocationId, status: 'IN_STOCK', updatedAt: device.updatedAt },
        data: { currentLocationId: destination.id },
      });
      if (updated.count !== 1) return { status: 'conflict' as const };
      const movement = await tx.inventoryMovement.create({ data: {
        type: 'TRANSFER', deviceId,
        fromLocationId: device.currentLocationId, toLocationId: destination.id,
        previousStatus: 'IN_STOCK', newStatus: 'IN_STOCK',
        actorId: user.id, reference: reference || null, notes: notes || null,
      }, select: { id: true, createdAt: true } });
      await tx.auditLog.create({ data: {
        action: 'INVENTORY_MOVEMENT', entityType: 'Device', entityId: deviceId, actorId: user.id,
        details: { movementId: movement.id, type: 'TRANSFER', fromLocationId: device.currentLocationId, toLocationId, reference: reference || null, notes: notes || null, internalCode:device.internalCode, serialNumber:device.serialNumber, before:{currentLocationId:device.currentLocationId,location:device.currentLocation?.name??null},after:{currentLocationId:destination.id,location:destination.name} },
      } });
      return { status: 'ok' as const, movement, internalCode: device.internalCode };
    }, { isolationLevel: 'Serializable', maxWait: 5000, timeout: 20000 });
    switch (result.status) {
      case 'not_found': return fail('Dispositivo no encontrado', 404);
      case 'invalid': return fail(result.issue, 409);
      case 'invalid_location': return fail('Almacén de destino no disponible', 400);
      case 'conflict': return fail('La ubicación del equipo cambió durante el proceso. Actualiza e inténtalo nuevamente.', 409);
      case 'ok': return NextResponse.json({ success: true, movement: result.movement, internalCode: result.internalCode }, { status: 201 });
    }
  } catch (error) {
    console.error('Error creando transferencia:', error);
    const result = inventoryOperationError(error);
    return fail(result.message, result.status);
  }
}
