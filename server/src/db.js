import mongoose from 'mongoose';

mongoose.set('sanitizeFilter', true);

export async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGODB_URI;
  if (!mongoUri) throw new Error('MONGODB_URI is not set');
  await mongoose.connect(mongoUri);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

export function isConnected() {
  return mongoose.connection.readyState === 1;
}

export function getConnection() {
  return mongoose.connection;
}
