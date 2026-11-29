import mongoose from 'mongoose';
import { env } from './env.js';

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3000;
const SERVER_SELECTION_TIMEOUT_MS = 5000;

let listenersRegistered = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const printConnectionHelp = (error) => {
  const message = error?.message || String(error);
  console.error(`❌ Error connecting to MongoDB: ${message}`);

  if (message.includes('ECONNREFUSED') || message.includes('timed out')) {
    console.error(
      '👉 MongoDB is not reachable at the configured DATABASE_URL.\n' +
      '   If you are using Docker, make sure Docker Desktop is running and start MongoDB from the project root:\n' +
      '     docker compose up -d\n' +
      '   Then verify it is healthy with:\n' +
      '     docker compose ps'
    );
  } else if (message.includes('Authentication failed') || message.includes('auth')) {
    console.error('👉 Check your MongoDB username/password in backend/.env (DATABASE_URL).');
  }
};

/**
 * Connects to MongoDB using Mongoose with bounded retries.
 * Retrying handles the brief window while a freshly started Docker container initializes.
 */
export const connectDB = async () => {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const conn = await mongoose.connect(env.DATABASE_URL, {
        serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
      });

      console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

      if (!listenersRegistered) {
        listenersRegistered = true;
        mongoose.connection.on('disconnected', () => {
          console.warn('⚠️ MongoDB disconnected!');
        });
        mongoose.connection.on('error', (err) => {
          console.error('❌ MongoDB connection error:', err);
        });
      }

      return conn;
    } catch (error) {
      if (attempt < MAX_RETRIES) {
        console.warn(
          `⚠️ MongoDB connection attempt ${attempt}/${MAX_RETRIES} failed (${error.message}). Retrying in ${RETRY_DELAY_MS / 1000}s...`
        );
        await sleep(RETRY_DELAY_MS);
      } else {
        printConnectionHelp(error);
        process.exit(1);
      }
    }
  }
};
