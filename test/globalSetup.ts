import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod: MongoMemoryServer;

export default async function globalSetup() {
  mongod = await MongoMemoryServer.create();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).__MONGOD_MEMORY_SERVER__ = mongod;
  process.env.MEMORY_MONGO_URI = mongod.getUri();
}
