import fs from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  const localMongod = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
  mongoServer = await MongoMemoryServer.create({
    ...(fs.existsSync(localMongod) ? { binary: { systemBinary: localMongod } } : {}),
  });
  const uri = mongoServer.getUri();
  await mongoose.connect(uri, { dbName: 'retail_test' });
}, 60000);

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key]?.deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
