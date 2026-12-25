// Shared by the app, Prisma CLI, admin/seed scripts and diagnostics.
// Never include connection strings or passwords in error messages.
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

/** @param {string | undefined} value @param {string} name */
function parseUrl(value, name) {
  if (!value) throw new Error(name + ' no está configurada.');
  let url;
  try { url = new URL(value); }
  catch { throw new Error(name + ' no es una URL PostgreSQL válida.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.pathname.length < 2) {
    throw new Error(name + ' debe indicar un servidor y una base PostgreSQL.');
  }
  return url;
}

/** @param {Record<string, string | undefined>} env */
export function getDatabaseMode(env = process.env) {
  const mode = env.DB_MODE || (env.NODE_ENV === 'production' ? 'supabase' : 'local');
  if (mode !== 'local' && mode !== 'supabase') throw new Error('DB_MODE debe ser local o supabase.');
  return mode;
}

/** @param {URL} url @param {string} name */
function assertLocal(url, name) {
  if (!localHosts.has(url.hostname)) {
    throw new Error(name + ' apunta fuera de tu equipo. DB_MODE=local solo acepta localhost, 127.0.0.1 o ::1.');
  }
  // pg and Prisma can interpret query parameters as connection overrides.
  for (const key of url.searchParams.keys()) {
    if (!['sslmode', 'schema', 'connect_timeout', 'connection_limit', 'pool_timeout'].includes(key)) {
      throw new Error(name + ' contiene un parámetro no admitido en modo local.');
    }
  }
}
const canonicalHost = (/** @type {string} */ host) => host === '[::1]' ? '[::1]' : '127.0.0.1';

/** @param {Record<string, string | undefined>} env */
export function getDatabaseUrls(env = process.env) {
  const mode = getDatabaseMode(env);
  const app = parseUrl(env.DATABASE_URL, 'DATABASE_URL');
  const direct = parseUrl(env.DIRECT_URL || (mode === 'local' ? env.DATABASE_URL : undefined), 'DIRECT_URL');
  if (mode === 'local') {
    assertLocal(app, 'DATABASE_URL');
    assertLocal(direct, 'DIRECT_URL');
    if (canonicalHost(app.hostname) !== canonicalHost(direct.hostname) ||
        (app.port || '5432') !== (direct.port || '5432') ||
        app.pathname !== direct.pathname ||
        (app.searchParams.get('schema') || 'public') !== (direct.searchParams.get('schema') || 'public')) {
      throw new Error('DATABASE_URL y DIRECT_URL deben apuntar a la misma base local (servidor, puerto, base y esquema).');
    }
    app.searchParams.set('sslmode', 'disable');
    direct.searchParams.set('sslmode', 'disable');
  } else {
    if (localHosts.has(app.hostname) || localHosts.has(direct.hostname)) {
      throw new Error('DB_MODE=supabase no admite una URL local.');
    }
  }
  return { mode, app, direct };
}

/** @param {Record<string, string | undefined>} env */
export function getAdapterConfig(env = process.env) {
  const { mode, app } = getDatabaseUrls(env);
  const schema = app.searchParams.get('schema') || 'public';
  if (mode === 'local') return {
    connectionString: app.toString(),
    ssl: false,
    schema,
  };
  const ca = Buffer.from(env.SUPABASE_CA_CERT_BASE64 || '', 'base64').toString('utf8');
  if (!ca.includes('-----BEGIN CERTIFICATE-----') || !ca.includes('-----END CERTIFICATE-----')) {
    throw new Error('SUPABASE_CA_CERT_BASE64 debe contener un certificado CA válido en modo supabase.');
  }
  // Keep production TLS verification enabled; remove conflicting URL SSL options.
  for (const key of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey', 'ssl', 'uselibpqcompat']) {
    app.searchParams.delete(key);
  }
  return { connectionString: app.toString(), ssl: { ca, rejectUnauthorized: true }, schema };
}
