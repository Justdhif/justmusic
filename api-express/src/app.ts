import cors from 'cors';
import express, {
  type ErrorRequestHandler,
  type Express,
} from 'express';
import { AppError, NotFoundException } from './domain/errors.js';
import libraryRoutes from './interfaces/http/routes/library.routes.js';
import musicRoutes from './interfaces/http/routes/music.routes.js';
import playlistsRoutes from './interfaces/http/routes/playlists.routes.js';
import profileRoutes from './interfaces/http/routes/profile.routes.js';
import { rateLimit } from './interfaces/http/middleware/rate-limit.middleware.js';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(rateLimit);

  app.get('/', (_req, res) => {
    res.json({ status: 'ok', service: 'api', health: '/api/v1/health' });
  });

  const api = express.Router();
  api.get('/', (_req, res) => {
    res.json({
      message: 'Hello World!',
      service: 'api',
      status: 'ok',
      health: '/api/v1/health',
    });
  });
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'api' });
  });
  api.use(musicRoutes);
  api.use(libraryRoutes);
  api.use(playlistsRoutes);
  api.use(profileRoutes);
  app.use('/api/v1', api);

  app.use((_req, _res, next) => next(new NotFoundException('Route not found')));
  app.use(errorHandler);
  return app;
}

const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      statusCode: error.statusCode,
      message: error.details ?? error.message,
      error: error.errorName,
    });
    return;
  }

  const parserError =
    typeof error === 'object' && error !== null ? error : undefined;
  const parserStatus =
    parserError && 'status' in parserError ? parserError.status : undefined;
  const parserMessage =
    parserError && 'message' in parserError ? parserError.message : undefined;
  if (
    typeof parserStatus === 'number' &&
    parserStatus >= 400 &&
    parserStatus < 500
  ) {
    res.status(parserStatus).json({
      statusCode: parserStatus,
      message:
        typeof parserMessage === 'string'
          ? parserMessage
          : 'Invalid request',
      error: parserStatus === 413 ? 'Payload Too Large' : 'Bad Request',
    });
    return;
  }

  console.error('Unhandled API error', error);
  res.status(500).json({
    statusCode: 500,
    message: 'Internal server error',
    error: 'Internal Server Error',
  });
};

const app = createApp();
export default app;
