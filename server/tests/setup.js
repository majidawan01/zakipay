import mongoose from 'mongoose';
import { afterAll, beforeAll } from 'vitest';
import '../src/db.js';
import { assertTestDb } from './db-guard.js';

const TEST_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/zakipay_test?replicaSet=rs0';

// Throws before connecting unless the database name ends with _test.
assertTestDb(TEST_URI);

beforeAll(async () => {
  await mongoose.connect(TEST_URI);
});

afterAll(async () => {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});
