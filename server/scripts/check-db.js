import 'dotenv/config';
import mongoose from 'mongoose';
import { User, Receipt, Counter, AuditLog } from '../src/models/index.js';

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is not set in .env');
  process.exit(1);
}

try {
  await mongoose.connect(uri);
  console.log('Connected to MongoDB\n');

  // Check replica set
  try {
    const admin = mongoose.connection.db.admin();
    const status = await admin.command({ replSetGetStatus: 1 });
    console.log(`Replica set: ${status.set} (${status.members.length} member(s))`);
    console.log(`  State: ${status.myState === 1 ? 'PRIMARY' : status.myState}\n`);
  } catch (err) {
    if (err.codeName === 'NoReplicationEnabled' || err.code === 76) {
      console.log('WARNING: Not connected to a replica set.');
      console.log('  Receipts need transactions, which require a replica set.');
      console.log('  See the instructions below to set up rs0.\n');
    } else {
      console.log(`Replica set check failed: ${err.message}\n`);
    }
  }

  // Sync indexes for all models
  const models = [
    { name: 'User', model: User },
    { name: 'Receipt', model: Receipt },
    { name: 'Counter', model: Counter },
    { name: 'AuditLog', model: AuditLog },
  ];

  for (const { name, model: m } of models) {
    await m.syncIndexes();
    const indexes = await m.collection.indexes();
    console.log(`${name} collection indexes:`);
    for (const idx of indexes) {
      const unique = idx.unique ? ' (UNIQUE)' : '';
      console.log(`  ${idx.name}: ${JSON.stringify(idx.key)}${unique}`);
    }
    console.log();
  }

  console.log('All indexes synced successfully.');
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
} finally {
  await mongoose.disconnect();
}
