import { app } from './src/app.js';
import { env } from './src/config/env.js';

const server = app.listen(env.PORT, () => {
  console.log(`🚪 API Gateway listening on http://localhost:${env.PORT}`);
});

const shutdown = (signal) => {
  console.log(`\n🛑 ${signal} received. Closing API Gateway...`);
  server.close(() => process.exit(0));
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
