import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { logger } from './config/logger';
import { errorHandler } from './middleware/errorHandler';
import { createAdminRouter } from './routes/admin.routes';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';

export interface AppDependencies {
  checkDatabaseReadiness?: () => Promise<boolean>;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin:
        env.NODE_ENV === 'production' ? false : env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  if (env.NODE_ENV !== 'test') {
    app.use(
      pinoHttp({
        logger,
        autoLogging: {
          ignore: (req) => req.url === '/api/health',
        },
      }),
    );
  }

  app.get('/api/health', async (_req: Request, res: Response) => {
    const dbReady = deps.checkDatabaseReadiness ? await deps.checkDatabaseReadiness() : true;
    const status = dbReady ? 'ok' : 'degraded';
    const httpStatus = dbReady ? 200 : 503;

    res.status(httpStatus).json({
      status,
      service: 'eventsphere-api',
      timestamp: new Date().toISOString(),
      database: dbReady ? 'connected' : 'unavailable',
    });
  });

  app.use('/api/auth', createAuthRouter());
  app.use('/api/events', createEventRouter());
  app.use('/api/bookings', createBookingRouter());
  app.use('/api/admin', createAdminRouter());

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
