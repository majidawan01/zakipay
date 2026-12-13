// Reads and checks the server settings from the environment.
// In production the server refuses to start with unsafe or missing settings.

const PLACEHOLDER_SECRETS = new Set([
  'change-me-to-a-random-string',
  'changeme',
  'change-me',
  'secret',
  'test-secret',
]);

const MIN_SECRET_LENGTH = 32;

export class ConfigError extends Error {
  constructor(problems) {
    super(`Unsafe or missing settings:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ConfigError';
    this.problems = problems;
  }
}

// ALLOWED_ORIGINS: empty, or a comma-separated list of full origins such as http://192.168.1.10:4000.
export function parseAllowedOrigins(raw) {
  const problems = [];
  const origins = [];
  if (raw === undefined || raw.trim() === '') return { origins, problems };

  for (const entry of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (entry.includes('*')) {
      problems.push(`ALLOWED_ORIGINS must not contain a wildcard: "${entry}"`);
      continue;
    }
    let url;
    try {
      url = new URL(entry);
    } catch {
      problems.push(`ALLOWED_ORIGINS entry is not a full origin (like http://192.168.1.10:4000): "${entry}"`);
      continue;
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== entry) {
      problems.push(
        `ALLOWED_ORIGINS entry must be scheme://host[:port] with no path or trailing slash: "${entry}"`,
      );
      continue;
    }
    origins.push(entry);
  }
  return { origins, problems };
}

// TRUST_PROXY: off unless set. "true" means exactly ONE proxy in front (Render), so req.ip is the
// address that proxy saw. A number trusts that many proxies. "Trust everything" is never allowed,
// because then any client could fake its address in X-Forwarded-For and dodge the login rate limit.
export function parseTrustProxy(raw) {
  if (raw === undefined || raw.trim() === '' || raw.trim() === 'false') return { value: false };
  const v = raw.trim();
  if (v === 'true') return { value: 1 };
  if (/^[1-5]$/.test(v)) return { value: Number(v) };
  return { error: `TRUST_PROXY must be "false", "true" (one proxy, e.g. Render) or a number of proxies 1-5, not "${raw}"` };
}

function parseBoolean(name, raw, problems) {
  if (raw === undefined || raw.trim() === '' || raw.trim() === 'false') return false;
  if (raw.trim() === 'true') return true;
  problems.push(`${name} must be "true" or "false", not "${raw}"`);
  return false;
}

// Database name from a mongodb:// or mongodb+srv:// address ('' if none).
export function databaseName(uri) {
  const match = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/.exec(uri || '');
  return match ? decodeURIComponent(match[1]) : '';
}

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const problems = [];

  const { origins, problems: originProblems } = parseAllowedOrigins(env.ALLOWED_ORIGINS);
  problems.push(...originProblems);

  if (!env.MONGODB_URI || env.MONGODB_URI.trim() === '') {
    problems.push('MONGODB_URI is missing. Example: mongodb://127.0.0.1:27017/zakipay?replicaSet=rs0');
  }

  const port = Number(env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push(`PORT must be a whole number from 1 to 65535, not "${env.PORT}"`);
  }

  if (production) {
    const secret = env.JWT_SECRET;
    if (!secret) {
      problems.push('JWT_SECRET is missing. Create one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
    } else if (PLACEHOLDER_SECRETS.has(secret.trim().toLowerCase()) || /change[-_ ]?me/i.test(secret)) {
      problems.push('JWT_SECRET is still the example placeholder. Replace it with a long random value.');
    } else if (secret.length < MIN_SECRET_LENGTH) {
      problems.push(`JWT_SECRET is too short (${secret.length} characters). Use at least ${MIN_SECRET_LENGTH}.`);
    }

    if (env.COOKIE_SECURE !== 'true' && env.COOKIE_SECURE !== 'false') {
      problems.push(
        'COOKIE_SECURE must be set explicitly to "false" (office PC over plain http) or "true" (https only).',
      );
    }
  }

  const trust = parseTrustProxy(env.TRUST_PROXY);
  if (trust.error) problems.push(trust.error);

  const demoMode = parseBoolean('DEMO_MODE', env.DEMO_MODE, problems);
  if (demoMode && env.MONGODB_URI && !databaseName(env.MONGODB_URI).toLowerCase().includes('demo')) {
    problems.push('DEMO_MODE=true needs a database whose name contains "demo" (for example zakipay_demo), so the demo can never use real data.');
  }

  if (problems.length) throw new ConfigError(problems);

  return {
    production,
    port,
    host: env.HOST || '0.0.0.0',
    mongoUri: env.MONGODB_URI,
    cookieSecure: env.COOKIE_SECURE === 'true',
    allowedOrigins: origins,
    trustProxy: trust.value ?? false,
    demoMode,
  };
}
