import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { User } from '../src/models/index.js';
import { createInterface } from 'readline';

const SALT_ROUNDS = 12;

function prompt(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

try {
  await mongoose.connect(process.env.MONGODB_URI);

  const existingAdmin = await User.findOne({ role: 'admin' });
  if (existingAdmin) {
    console.error(`An admin already exists: "${existingAdmin.username}". Refusing to create another.`);
    process.exit(1);
  }

  const username = process.env.ADMIN_USERNAME || await prompt('Admin username: ');
  const password = process.env.ADMIN_PASSWORD || await prompt('Admin password: ');
  const name     = process.env.ADMIN_NAME     || await prompt('Display name: ');
  const code     = process.env.ADMIN_CODE     || await prompt('Receipt code prefix (e.g. KBL): ');

  if (!username || !password || !name || !code) {
    console.error('All fields are required.');
    process.exit(1);
  }

  if (password.length < 6) {
    console.error('Password must be at least 6 characters.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const admin = await User.create({
    name,
    username,
    passwordHash,
    role: 'admin',
    code,
  });

  console.log(`Admin created: ${admin.username} (${admin.name}), code: ${admin.code}`);
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
} finally {
  await mongoose.disconnect();
}
