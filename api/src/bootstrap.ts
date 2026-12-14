import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export function configureApp(app: INestApplication) {
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
    credentials: true,
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/') {
      res.json({ status: 'ok', service: 'api', health: '/api/v1/health' });
      return;
    }
    next();
  });

  app.setGlobalPrefix('api/v1');
}
