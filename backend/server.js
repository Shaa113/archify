import { app } from './src/app.js';
import { env } from './src/config/env.js';
import { connectDB } from './src/config/db.js';

// 1. The Server Entry Point
// This file has one single responsibility: starting the application.
// It imports the fully configured Express app and tells it to listen for incoming connections.

const startServer = async () => {
  try {
    // Connect to MongoDB first.
    // We MUST await this. If the DB fails to connect, the error is caught
    // and the server refuses to start, preventing data loss.
    await connectDB();

    app.listen(env.PORT, () => {
      console.log(`🚀 Server is running on http://localhost:${env.PORT}`);
      console.log(`Environment: ${env.NODE_ENV}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// 2. Execute the function to start the server
startServer();
