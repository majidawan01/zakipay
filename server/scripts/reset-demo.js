// Wipes a DEMO database (all its collections), so seed:demo can fill it again.
//
//   MONGODB_URI=<...a database whose name contains "demo"...>
//   npm run reset:demo --prefix server -- --yes
//
// It does not read server/.env. It refuses unless the database name in MONGODB_URI contains
// "demo" and you add --yes. It never touches any other database.
import mongoose from 'mongoose';
import { databaseName } from '../src/config.js';

function fail(message) {
  console.error(`\nreset:demo refused: ${message}\n`);
  process.exit(1);
}

const uri = process.env.MONGODB_URI;
if (!uri) fail('MONGODB_URI is not set.');
const dbName = databaseName(uri);
if (!dbName.toLowerCase().includes('demo')) fail(`the database name "${dbName || '(none)'}" does not contain "demo". Only demo databases can be wiped.`);
if (!process.argv.includes('--yes')) fail(`this deletes everything in "${dbName}". Run again with --yes to confirm.`);

try {
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  if (db.databaseName !== dbName || !db.databaseName.toLowerCase().includes('demo')) {
    fail(`connected to "${db.databaseName}", expected a demo database.`);
  }
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  for (const { name } of collections) {
    if (name.startsWith('system.')) continue;
    const count = await db.collection(name).countDocuments();
    await db.collection(name).drop();
    console.log(`  dropped ${name} (${count} documents)`);
  }
  console.log(`Demo database "${dbName}" is now empty. Run seed:demo to fill it again.`);
} catch (err) {
  console.error(`reset:demo failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
