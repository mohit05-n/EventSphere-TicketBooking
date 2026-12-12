import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { checkDatabaseReadiness, prisma } from './config/prisma';

const app = createApp({ checkDatabaseReadiness });

const server = app.listen(env.PORT, '0.0.0.0', () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'EventSphere API server started');
});

function shutdown(signal: string): void {
  logger.info({ signal }, 'Received shutdown signal, closing HTTP server');
  server.close(async (err) => {
    if (err) {
      logger.error({ err }, 'Error while closing HTTP server');
      await prisma.$disconnect().catch(() => undefined);
      process.exit(1);
    }
    await prisma.$disconnect().catch(() => undefined);
    logger.info('HTTP server and database connections closed cleanly');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
