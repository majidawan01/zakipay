// Checks server/.env as production would, without starting the server or touching the database.
// Usage: npm run check:config   (prints OK, or every problem and exits with code 1)
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { loadConfig, ConfigError } from '../src/config.js';

const envFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');
const result = dotenv.config({ path: envFile, quiet: true });
if (result.error) {
  console.error(`Cannot read ${envFile}. Copy server/.env.example to server/.env and fill it in.`);
  process.exit(1);
}

try {
  const c = loadConfig({ ...process.env, NODE_ENV: 'production' });
  console.log(`OK: production settings are safe (port ${c.port}, cookie secure: ${c.cookieSecure}, allowed origins: ${c.allowedOrigins.length ? c.allowedOrigins.join(', ') : 'none'}).`);
} catch (err) {
  if (err instanceof ConfigError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
