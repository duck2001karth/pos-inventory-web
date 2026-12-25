import '../lib/load-project-env.mjs';
import { getDatabaseUrls, getAdapterConfig } from '../lib/database-config.mjs';
import pg from 'pg';

async function check() {
  const { mode, app, direct } = getDatabaseUrls();
  const { schema, ...options } = getAdapterConfig();
  if ((process.env.SESSION_SECRET ?? '').length < 32) {
    throw new Error('SESSION_SECRET debe tener al menos 32 caracteres aleatorios.');
  }
  console.log('Modo:', mode);
  console.log('Aplicación:', app.hostname + ':' + (app.port || '5432') + app.pathname);
  console.log('Migraciones:', direct.hostname + ':' + (direct.port || '5432') + direct.pathname);
  console.log('Esquema:', schema);
  console.log('SESSION_SECRET: OK');
  if (!process.argv.includes('--connect')) return;
  const client = new pg.Client({ ...options, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    const result = await client.query('SELECT current_database() AS base, inet_server_addr()::text AS servidor, inet_server_port() AS puerto');
    console.log('Conexión real verificada:', result.rows[0]);
  } finally {
    await client.end();
  }
}
check().catch(error => {
  // Do not print connection options or secrets.
  console.error('Error de configuración/conexión:', error instanceof Error ? error.message : 'Error desconocido');
  process.exitCode = 1;
});
