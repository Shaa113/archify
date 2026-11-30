import mongoose from 'mongoose';
import { app } from './src/app.js';
import { env } from './src/config/env.js';
import { connectDB } from './src/config/db.js';
import { connectRedis, closeRedis } from './src/config/redis.js';

let server;

const shutdown = (signal) => {
  console.log(`\n🛑 ${signal} received. Closing HTTP server and MongoDB connection...`);
  const forceExit = setTimeout(() => {
    console.error('⚠️ Graceful shutdown timed out, forcing exit.');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  if (!server) {
    mongoose.connection.close(false).finally(() => process.exit(0));
    return;
  }

  server.close(() => {
    Promise.allSettled([
      mongoose.connection.close(false),
      closeRedis()
    ]).then(() => {
      clearTimeout(forceExit);
      process.exit(0);
    }).catch(() => process.exit(1));
  });
};

const startServer = async () => {
  try {
    await connectDB();
    await connectRedis();
    server = app.listen(env.PORT, () => {
      console.log(`🚀 Server is running on http://localhost:${env.PORT}`);
      console.log(`Environment: ${env.NODE_ENV}`);
    });

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
