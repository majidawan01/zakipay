import { existsSync } from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Read server/.env, whatever folder the process was started from (npm script, Scheduled Task).
// NO_ENV_FILE=true skips it, so a run uses ONLY the environment variables set for it
// (for example a local demo, which must not pick up the office settings in server/.env).
const useEnvFile = process.env.NO_ENV_FILE !== 'true';
if (useEnvFile) dotenv.config({ path: path.join(serverDir, '.env'), quiet: true });

const { loadConfig, ConfigError } = await import('./config.js');
const { createApp } = await import('./app.js');
const { connectDB, disconnectDB } = await import('./db.js');

let config;
try {
  config = loadConfig();
} catch (err) {
  if (err instanceof ConfigError) {
    const where = useEnvFile ? 'server/.env' : 'the environment variables of this run (NO_ENV_FILE=true)';
    console.error(`\nZakiPay will not start. Fix ${where} first.\n${err.message}\n`);
    process.exit(1);
  }
  throw err;
}

const clientDist = path.resolve(serverDir, '..', 'client', 'dist');
if (config.production && !existsSync(path.join(clientDist, 'index.html'))) {
  console.error(`\nZakiPay will not start: the built app is missing (${clientDist}).\nRun "npm run build:all" in the project folder first.\n`);
  process.exit(1);
}

try {
  await connectDB(config.mongoUri);
  console.log('Connected to MongoDB');
} catch (err) {
  console.error('MongoDB connection failed:', err.message);
  process.exit(1);
}

const app = createApp({
  clientDist: config.production ? clientDist : undefined,
  trustProxy: config.trustProxy,
  demoMode: config.demoMode,
});

function localAddresses(port) {
  const urls = [`http://localhost:${port}`];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) urls.push(`http://${a.address}:${port}`);
    }
  }
  return urls;
}

const server = app.listen(config.port, config.host, () => {
  console.log(`ZakiPay ${config.production ? 'production' : 'development'} server listening on ${config.host}:${config.port}`);
  if (!useEnvFile) console.log('NO_ENV_FILE=true: server/.env was not read; only this run\'s environment variables are used.');
  if (config.demoMode) console.log('DEMO MODE: fake data only (banner shown on every page).');
  if (config.trustProxy) console.log(`Trusting ${config.trustProxy} proxy hop(s) for client address and https.`);
  if (config.production) {
    console.log('Open the app at:');
    for (const url of localAddresses(config.port)) console.log(`  ${url}`);
  }
});

server.on('error', (err) => {
  console.error(`Cannot listen on port ${config.port}: ${err.message}`);
  process.exit(1);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close();
  await disconnectDB().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
