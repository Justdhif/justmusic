import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AppModule } from '../dist/app.module.js';
import { configureApp } from '../dist/bootstrap.js';

type ExpressHandler = (req: Request, res: Response) => unknown;

let cachedHandler: ExpressHandler | null = null;
let initPromise: Promise<ExpressHandler> | null = null;

async function getServer(): Promise<ExpressHandler> {
  if (cachedHandler) return cachedHandler;
  if (!initPromise) {
    initPromise = (async () => {
      const app = await NestFactory.create(AppModule);
      configureApp(app);
      await app.init();
      const instance = app.getHttpAdapter().getInstance() as ExpressHandler;
      cachedHandler = instance;
      return instance;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function handler(req: Request, res: Response) {
  const server = await getServer();
  return server(req, res);
}
