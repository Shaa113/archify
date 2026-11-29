import mongoose from 'mongoose';
import { env } from './env.js';

/**
 * Connects to the MongoDB database using Mongoose.
 * 
 * Why this file exists:
 * Isolating the database connection logic makes our server.js cleaner and allows
 * us to easily add connection retries, event listeners, or different logic for tests.
 */
export const connectDB = async () => {
  try {
    // Mongoose handles the connection pool internally.
    // We await the connection before proceeding to ensure the DB is ready.
    const conn = await mongoose.connect(env.DATABASE_URL);
    
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

    // Set up event listeners for the connection after it's established
    // This helps us debug if the database drops while the app is running.
    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️ MongoDB disconnected!');
    });

    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });

  } catch (error) {
    console.error('❌ Error connecting to MongoDB:');
    console.error(error.message);
    // Exit the process with failure. We don't want the app running without a DB.
    process.exit(1);
  }
};
