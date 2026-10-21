import mongoose from 'mongoose';

export default async function globalTeardown() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mongod = (globalThis as any).__MONGOD_MEMORY_SERVER__ as MongoMemoryServer | undefined;
  if (mongod) {
    await mongod.stop();
  }
}
