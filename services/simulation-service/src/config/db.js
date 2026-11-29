import mongoose from 'mongoose';
import { env } from './env.js';

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3000;

export const connectDB = async () => {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const conn = await mongoose.connect(env.DATABASE_URL, { serverSelectionTimeoutMS: 5000 });
      console.log(`✅ simulation-service MongoDB Connected: ${conn.connection.host}`);
      return conn;
    } catch (error) {
      if (attempt < MAX_RETRIES) {
        console.warn(`⚠️ MongoDB attempt ${attempt}/${MAX_RETRIES} failed. Retrying...`);
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      } else {
        console.error('❌ simulation-service failed to connect to MongoDB:', error.message);
        process.exit(1);
      }
    }
  }
};
