// Compares two databases collection by collection (READ ONLY: it never writes anything).
// Use it after a test restore to prove the restored copy matches the original:
//   npm run verify:restore --prefix server -- zakipay zakipay_restore_test
// Optional third argument: MongoDB address (default mongodb://127.0.0.1:27017/?directConnection=true)
// For each collection it checks: document count, a SHA-256 of all documents (sorted by _id),
// and the index definitions. Exit code 0 = identical, 1 = different.
import { createHash } from 'crypto';
import mongoose from 'mongoose';

// The MongoDB driver that mongoose already ships with.
const { MongoClient, BSON } = mongoose.mongo;
const { EJSON } = BSON;

const [dbA, dbB, uri = 'mongodb://127.0.0.1:27017/?directConnection=true'] = process.argv.slice(2);
if (!dbA || !dbB) {
  console.error('Usage: npm run verify:restore --prefix server -- <original-db> <restored-db>');
  process.exit(2);
}

async function describeDb(client, name) {
  const db = client.db(name);
  const result = {};
  const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((n) => !n.startsWith('system.'))
    .sort();
  for (const coll of collections) {
    const hash = createHash('sha256');
    let count = 0;
    for await (const doc of db.collection(coll).find({}).sort({ _id: 1 })) {
      hash.update(EJSON.stringify(doc, { relaxed: false }));
      hash.update('\n');
      count += 1;
    }
    const indexes = (await db.collection(coll).indexes())
      .map(({ key, unique, partialFilterExpression }) => JSON.stringify({ key, unique: !!unique, partialFilterExpression }))
      .sort();
    result[coll] = { count, sha256: hash.digest('hex'), indexes };
  }
  return result;
}

const client = new MongoClient(uri, { readPreference: 'primary' });
try {
  await client.connect();
  const [a, b] = [await describeDb(client, dbA), await describeDb(client, dbB)];
  const names = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  if (names.length === 0) {
    console.error(`Both "${dbA}" and "${dbB}" are empty or do not exist.`);
    process.exit(1);
  }
  let same = true;
  console.log(`${'collection'.padEnd(14)} ${dbA.padEnd(22)} ${dbB.padEnd(22)} result`);
  for (const n of names) {
    const x = a[n];
    const y = b[n];
    const ok = x && y && x.count === y.count && x.sha256 === y.sha256 && JSON.stringify(x.indexes) === JSON.stringify(y.indexes);
    if (!ok) same = false;
    const show = (v) => (v ? `${v.count} docs ${v.sha256.slice(0, 10)}` : 'missing');
    console.log(`${n.padEnd(14)} ${show(x).padEnd(22)} ${show(y).padEnd(22)} ${ok ? 'MATCH' : 'DIFFERENT'}${x && y && JSON.stringify(x.indexes) !== JSON.stringify(y.indexes) ? ' (indexes differ)' : ''}`);
  }
  console.log(same ? `\nOK: "${dbB}" is identical to "${dbA}" (documents and indexes).` : `\nNOT IDENTICAL: see the rows marked DIFFERENT.`);
  process.exit(same ? 0 : 1);
} finally {
  await client.close();
}
