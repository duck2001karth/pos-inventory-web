import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getAdapterConfig, getDatabaseUrls } from '../lib/database-config.mjs';

const ownDb = 'postgresql://postgres:dummy@127.0.0.1:5432/pos_inventory_local?schema=public';
const cloudDb = 'postgresql://postgres:dummy@db.example.supabase.co:5432/postgres?sslmode=require';

test('local uses a loopback server and does not need a Supabase CA', () => {
  const config = getAdapterConfig({ DB_MODE: 'local', DATABASE_URL: ownDb });
  assert.equal(config.ssl, false);
  assert.equal(new URL(config.connectionString).searchParams.get('sslmode'), 'disable');
  assert.equal(config.schema, 'public');
});

test('local rejects cloud URLs and inherited remote migration URL', () => {
  assert.throws(() => getDatabaseUrls({ DB_MODE: 'local', DATABASE_URL: cloudDb }), /fuera/);
  assert.throws(() => getDatabaseUrls({ DB_MODE: 'local', DATABASE_URL: ownDb, DIRECT_URL: cloudDb }), /fuera/);
});

test('local rejects a different port, database, schema or connection override', () => {
  for (const direct of [
    ownDb.replace('5432', '5433'), ownDb.replace('pos_inventory_local', 'otro'),
    ownDb.replace('public', 'otro'), ownDb + '&host=db.example.supabase.co',
  ]) {
    assert.throws(() => getDatabaseUrls({ DB_MODE: 'local', DATABASE_URL: ownDb, DIRECT_URL: direct }));
  }
});

test('remote requires a certificate and will not allow a mixed local target', () => {
  assert.throws(() => getAdapterConfig({ DB_MODE: 'supabase', DATABASE_URL: cloudDb, DIRECT_URL: cloudDb }), /certificado/);
  assert.throws(() => getDatabaseUrls({ DB_MODE: 'supabase', DATABASE_URL: cloudDb, DIRECT_URL: ownDb }), /local/);
  const ca = '-----BEGIN CERTIFICATE-----\nexample\n-----END CERTIFICATE-----';
  const options = getAdapterConfig({
    DB_MODE: 'supabase', DATABASE_URL: cloudDb, DIRECT_URL: cloudDb,
    SUPABASE_CA_CERT_BASE64: Buffer.from(ca).toString('base64'),
  });
  assert.deepEqual(options.ssl, { ca, rejectUnauthorized: true });
  assert.equal(new URL(options.connectionString).searchParams.has('sslmode'), false);
});

test('development defaults to local and production retains verified remote mode', () => {
  assert.throws(() => getDatabaseUrls({ NODE_ENV: 'development', DATABASE_URL: cloudDb, DIRECT_URL: cloudDb }), /fuera/);
  assert.equal(getDatabaseUrls({ NODE_ENV: 'production', DATABASE_URL: cloudDb, DIRECT_URL: cloudDb }).mode, 'supabase');
});
