// One-time MongoDB setup check for the office PC (no mongosh needed).
//   npm run setup:mongo --prefix server
// 1. Connects to MongoDB on 127.0.0.1:27017.
// 2. Reports the bindIp MongoDB was started with (it must be 127.0.0.1 only).
// 3. If the replica set "rs0" is not initiated yet, runs rs.initiate with the single member
//    127.0.0.1:27017 (needs replication.replSetName: rs0 in mongod.cfg). Otherwise changes nothing.
// 4. Waits until this node is PRIMARY (writable) and reports the result.
import mongoose from 'mongoose';

const { MongoClient } = mongoose.mongo;
const URI = 'mongodb://127.0.0.1:27017/?directConnection=true';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
let failed = false;
try {
  await client.connect();
  const admin = client.db('admin');

  const opts = await admin.command({ getCmdLineOpts: 1 });
  const bindIp = opts.parsed?.net?.bindIp ?? '(not set: MongoDB default is localhost only)';
  const bindAll = opts.parsed?.net?.bindIpAll === true;
  const replSetName = opts.parsed?.replication?.replSetName;
  console.log(`MongoDB version: ${(await admin.command({ buildInfo: 1 })).version}`);
  console.log(`bindIp: ${bindIp}${bindAll ? ' + bindIpAll=true' : ''}`);
  if (bindAll || String(bindIp).split(',').some((ip) => !['127.0.0.1', 'localhost', '::1'].includes(ip.trim()) && !String(bindIp).startsWith('('))) {
    console.error('WARNING: MongoDB listens on more than 127.0.0.1. Set "net: bindIp: 127.0.0.1" in mongod.cfg and restart the MongoDB service.');
    failed = true;
  } else {
    console.log('OK: MongoDB only listens on this PC (127.0.0.1).');
  }

  if (!replSetName) {
    console.error('ERROR: mongod.cfg has no "replication: replSetName: rs0". Add it, restart the MongoDB service, run this again.');
    process.exitCode = 1;
  } else {
    try {
      const status = await admin.command({ replSetGetStatus: 1 });
      console.log(`Replica set "${status.set}" already initiated; nothing changed.`);
    } catch (err) {
      if (err.code === 94 || /no replset config/i.test(err.message)) {
        console.log(`Initiating replica set "${replSetName}" with member 127.0.0.1:27017 ...`);
        await admin.command({ replSetInitiate: { _id: replSetName, members: [{ _id: 0, host: '127.0.0.1:27017' }] } });
      } else {
        throw err;
      }
    }

    let hello;
    for (let i = 0; i < 30; i++) {
      hello = await admin.command({ hello: 1 });
      if (hello.isWritablePrimary) break;
      await sleep(1000);
    }
    if (hello.isWritablePrimary) {
      console.log(`OK: replica set "${hello.setName}" is ready, this node is PRIMARY (${hello.me}). Transactions will work.`);
    } else {
      console.error('ERROR: this node did not become PRIMARY within 30 seconds. Check the MongoDB log.');
      failed = true;
    }
  }
} catch (err) {
  console.error(`Cannot use MongoDB at 127.0.0.1:27017: ${err.message}`);
  console.error('Is the "MongoDB" Windows service running? (Get-Service MongoDB)');
  failed = true;
} finally {
  await client.close();
}
if (failed) process.exitCode = 1;
