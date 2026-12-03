import { env } from './src/config/env.js';
import { connectRedis, closeRedis } from './src/config/redis.js';

await connectRedis();
const { app } = await import('./src/app.js');

const server = app.listen(env.PORT, () => {
  console.log(`🚪 API Gateway listening on http://localhost:${env.PORT}`);
});

const shutdown = (signal) => {
  console.log(`\n🛑 ${signal} received. Closing API Gateway...`);
  server.close(async () => {
    await closeRedis();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
