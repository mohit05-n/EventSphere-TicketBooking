import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { logger } from './config/logger';
import { openApiSpec } from './docs/openapi';
import { errorHandler } from './middleware/errorHandler';
import { createAdminRouter } from './routes/admin.routes';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';

export interface AppDependencies {
  checkDatabaseReadiness?: () => Promise<boolean>;
  serveStatic?: boolean;
  frontendDistDir?: string;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
    }),
  );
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

  if (env.ENABLE_SWAGGER) {
    app.get('/api/docs.json', (_req: Request, res: Response) => {
      res.status(200).json(openApiSpec);
    });

    app.use(
      '/api/docs',
      helmet({ contentSecurityPolicy: false }),
      swaggerUi.serve,
      swaggerUi.setup(openApiSpec, {
        customSiteTitle: 'EventSphere API Documentation',
      }),
    );
  }

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found',
      },
    });
  });

  app.use(errorHandler);

  const shouldServeStatic = deps.serveStatic ?? env.NODE_ENV === 'production';
  const staticDir = deps.frontendDistDir ?? path.resolve(__dirname, '../../frontend/dist');
  const indexHtmlPath = path.join(staticDir, 'index.html');

  if (shouldServeStatic && fs.existsSync(indexHtmlPath)) {
    app.use(express.static(staticDir));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  return app;
}
