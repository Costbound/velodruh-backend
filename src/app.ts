import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import {
  errorHandler,
  notFoundHandler,
  requestIdMiddleware,
} from './middlewares/error-handler.js';
import apiRouter from './routes/api.router.js';
import docsRouter from './routes/docs.route.js';
import healthRouter from './routes/health.route.js';

export function createApp(): Express {
  const app = express();

  // Case-insensitive: browsers always lowercase the Origin header's
  // hostname (hostnames are case-insensitive per RFC 3986), but e.g. an
  // ALB's auto-generated DNS name can come back with mixed case from its
  // CloudFormation attribute. A strict-equality array match (as the `cors`
  // package does by default) would then never match a real browser
  // request, so origins are compared via a lowercase function instead.
  const allowedOrigins = env.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim().toLowerCase())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin:
        allowedOrigins.length > 0
          ? (origin, callback) => {
              callback(null, !origin || allowedOrigins.includes(origin.toLowerCase()));
            }
          : true,
      credentials: true,
    }),
  );
  app.use(requestIdMiddleware);
  app.use(express.json());

  app.use('/health', healthRouter);
  app.use(docsRouter);
  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
