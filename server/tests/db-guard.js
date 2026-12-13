// Tests drop their database at the end, so only *_test databases are allowed.
export function testDbName(uri) {
  const match = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/.exec(uri);
  return match ? decodeURIComponent(match[1]) : '';
}

export function assertTestDb(uri) {
  const dbName = testDbName(uri);
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run tests: database "${dbName || '(none)'}" does not end with "_test". ` +
      'Set MONGODB_URI to a test database such as mongodb://127.0.0.1:27017/zakipay_test?replicaSet=rs0',
    );
  }
  return dbName;
}
