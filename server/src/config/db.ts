import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(): Promise<typeof mongoose> {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI is missing. Configure it in server/.env.');
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(env.mongoUri, {
    dbName: env.mongoDbName,
    serverSelectionTimeoutMS: 12000,
    maxPoolSize: 10,
  });

  console.log(`[FoodLoop DB] Connected to MongoDB (${conn.connection.name})`);
  return conn;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
