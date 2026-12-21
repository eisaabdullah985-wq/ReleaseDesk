import mongoose from 'mongoose';

let supportsTransactionsCache = null;

export async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);

  // Detect replica set support once so promotion/rollback can use transactions when available (e.g., Atlas)
  try {
    const admin = mongoose.connection.db.admin();
    const status = await admin.command({ hello: 1 });
    supportsTransactionsCache = Boolean(status.setName || status.msg === 'isdbgrid');
  } catch {
    supportsTransactionsCache = false;
  }

  return mongoose.connection;
}

export function dbSupportsTransactions() {
  return Boolean(supportsTransactionsCache);
}

export async function disconnectDB() {
  supportsTransactionsCache = null;
  await mongoose.disconnect();
}
