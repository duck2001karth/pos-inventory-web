-- Sync the existing Device schema for fresh installations.
-- IF NOT EXISTS also supports databases where the second IMEI was added manually.
ALTER TABLE "Device" ADD COLUMN IF NOT EXISTS "imei2" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Device_imei2_key" ON "Device"("imei2");
