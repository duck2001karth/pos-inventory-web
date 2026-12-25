import 'server-only';
import { prisma } from '@/lib/prisma';
import { auditDevices } from './quality-audit';

// Audit all inventory records before filtering so cross-record duplicates are found.
export async function loadQualityAudit() {
  const devices = await prisma.device.findMany({
    select: {
      id: true, internalCode: true, serialNumber: true, imei: true, imei2: true,
      status: true, createdAt: true,
      model: { select: { brand: true, model: true } },
      currentLocation: { select: { name: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  return auditDevices(devices);
}
