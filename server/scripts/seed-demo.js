// Fills an EMPTY demo database with fake users and fake receipts.
//
//   DEMO_MODE=true and MONGODB_URI=<...a database whose name contains "demo"...>
//   npm run seed:demo --prefix server
//
// It does not read server/.env: set both variables yourself (see docs/DEPLOY_DEMO.md), so it can
// never run against the office database by accident. It refuses to run unless DEMO_MODE=true, the
// database name contains "demo", and the database has no users and no receipts yet
// (empty it first with: npm run reset:demo --prefix server -- --yes).
//
// Creates: 1 demo admin + 2 demo operators with random strong passwords that are PRINTED ONCE
// below and never written to any file or log, and 15 invented receipts in AFN, USD and PKR
// (one voided by the admin and reissued). Receipts go through the real API in this process,
// so numbering, validation, audit log, void and reissue follow exactly the same rules.
import { randomBytes, randomUUID } from 'crypto';
import bcrypt from 'bcrypt';
import { databaseName } from '../src/config.js';
import { connectDB, disconnectDB } from '../src/db.js';
import { User, Receipt, Counter, AuditLog } from '../src/models/index.js';
import { createApp } from '../src/app.js';

function fail(message) {
  console.error(`\nseed:demo refused: ${message}\n`);
  process.exit(1);
}

const uri = process.env.MONGODB_URI;
if (process.env.DEMO_MODE !== 'true') fail('DEMO_MODE must be set to true.');
if (!uri) fail('MONGODB_URI is not set.');
const dbName = databaseName(uri);
if (!dbName.toLowerCase().includes('demo')) fail(`the database name "${dbName || '(none)'}" does not contain "demo".`);

const kabulDate = (daysAgo) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kabul', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(Date.now() - daysAgo * 86400000));

// Obviously fake: every name starts with "ډیمو" (demo), phones start with 0000 (no real number does),
// tazkira numbers start with DEMO-. Names are Pashto only: mixing in English text inside brackets
// displays in a confusing order in right-to-left lines.
const fakePhone = (n) => `0000-000-${String(n).padStart(3, '0')}`;
const RECEIPTS = [
  // [operator, daysAgo, amount, commission, currency, province, amount in words]
  [1, 9, '1000', '20', 'AFN', 'کابل', 'یو زر افغانۍ'],
  [1, 9, '2500', '50', 'AFN', 'هرات', 'دوه زره پنځه سوه افغانۍ'],
  [1, 8, '500', '5', 'USD', 'بلخ', 'پنځه سوه ډالر'],
  [1, 7, '10000', '100', 'PKR', 'ننگرهار', 'لس زره روپۍ'],
  [1, 6, '750.50', '15', 'AFN', 'کندهار', 'اوه سوه پنځوس افغانۍ او پنځوس پیسې'],
  [1, 4, '1200', '12', 'USD', 'کابل', 'یو زر دوه سوه ډالر'],
  [1, 2, '3000', '30', 'PKR', 'خوست', 'درې زره روپۍ'],
  [2, 8, '15000', '150', 'AFN', 'کندز', 'پنځلس زره افغانۍ'],
  [2, 6, '200', '2', 'USD', 'غزنی', 'دوه سوه ډالر'],
  [2, 5, '25000', '200', 'PKR', 'پکتیا', 'پنځه ویشت زره روپۍ'],
  [2, 3, '4000', '40', 'AFN', 'بامیان', 'څلور زره افغانۍ'],
  [2, 1, '100', '1', 'USD', 'کابل', 'سل ډالر'],
  [2, 1, '6000', '60', 'PKR', 'هلمند', 'شپږ زره روپۍ'],
  [2, 0, '900', '10', 'AFN', 'پروان', 'نه سوه افغانۍ'],
];

let server;
try {
  await connectDB(uri);
  if ((await User.countDocuments()) > 0 || (await Receipt.countDocuments()) > 0) {
    fail(`database "${dbName}" is not empty. Empty it first: npm run reset:demo --prefix server -- --yes`);
  }
  await Promise.all([User.init(), Receipt.init(), Counter.init(), AuditLog.init()]);

  const password = () => randomBytes(15).toString('base64url'); // 20 random characters
  const people = [
    { key: 'admin', name: 'ډیمو مدیر', username: 'demo_admin', role: 'admin', code: 'DMA' },
    { key: 1, name: 'ډیمو کارکوونکی ۱', username: 'demo_operator1', role: 'operator', code: 'DM1' },
    { key: 2, name: 'ډیمو کارکوونکی ۲', username: 'demo_operator2', role: 'operator', code: 'DM2' },
  ];
  for (const p of people) {
    p.password = password();
    await User.create({ name: p.name, username: p.username, role: p.role, code: p.code, passwordHash: await bcrypt.hash(p.password, 12) });
  }

  // Use the real API on a private local port.
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (cookie, method, path, body) => {
    const res = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
    return { data, res };
  };
  const cookies = {};
  for (const p of people) {
    const { res } = await call(null, 'POST', '/api/auth/login', { username: p.username, password: p.password });
    cookies[p.key] = res.headers.get('set-cookie').split(';')[0];
  }

  const saved = [];
  let n = 0;
  for (const [op, daysAgo, amount, commission, currency, province, words] of RECEIPTS) {
    n += 1;
    const { data } = await call(cookies[op], 'POST', '/api/receipts', {
      receiptDate: kabulDate(daysAgo),
      sender: { name: `ډیمو لیږونکی ${n}`, phone: fakePhone(100 + n) },
      receiver: { name: `ډیمو اخیستونکی ${n}`, phone: fakePhone(200 + n), tazkiraNo: `DEMO-${String(n).padStart(4, '0')}` },
      province, amount, commission, currency, amountInWords: words, clientRequestId: randomUUID(),
    });
    saved.push(data);
  }

  // Receipt 2 was "typed wrong": the admin voids it and operator 1 reissues the corrected one.
  const wrong = saved[1];
  await call(cookies.admin, 'POST', `/api/receipts/${wrong._id}/void`, { reason: 'ډیمو: مقدار غلط ولیکل شو' });
  const { data: fixed } = await call(cookies[1], 'POST', '/api/receipts', {
    receiptDate: wrong.receiptDate,
    sender: wrong.sender, receiver: wrong.receiver, province: wrong.province,
    amount: '2050', commission: '50', currency: 'AFN', amountInWords: 'دوه زره پنځوس افغانۍ',
    clientRequestId: randomUUID(), replacesReceiptId: wrong._id,
  });

  const total = await Receipt.countDocuments();
  console.log(`\nDemo data created in database "${dbName}":`);
  console.log(`  ${total} receipts (AFN, USD, PKR); ${wrong.receiptNo} voided and reissued as ${fixed.receiptNo}.`);
  console.log('\nDemo logins. SHOWN ONCE ONLY, NOT SAVED ANYWHERE: copy them now.');
  console.log('  role       username         password');
  for (const p of people) console.log(`  ${p.role.padEnd(10)} ${p.username.padEnd(16)} ${p.password}`);
  console.log('\nTo make new passwords later: npm run reset:demo --prefix server -- --yes, then seed:demo again.\n');
} catch (err) {
  console.error(`\nseed:demo failed: ${err.message}\n`);
  process.exitCode = 1;
} finally {
  if (server) server.close();
  await disconnectDB().catch(() => {});
}
