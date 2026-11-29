import mongoose from 'mongoose';
import { app } from './src/app.js';
import { env } from './src/config/env.js';
import { connectDB } from './src/config/db.js';

let server;
const shutdown = () => {
  if (!server) {
    mongoose.connection.close(false).finally(() => process.exit(0));
    return;
  }
  server.close(() => mongoose.connection.close(false).finally(() => process.exit(0)));
};

connectDB().then(() => {
  server = app.listen(env.PORT, () => {
    console.log(`⚡ simulation-service listening on http://localhost:${env.PORT}`);
  });
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
});
