import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { type Express } from 'express';
import { AppModule } from '../dist/app.module.js';
import { configureApp } from '../dist/bootstrap.js';

let cachedExpressApp: Express | null = null;
let initPromise: Promise<Express> | null = null;

async function getServer(): Promise<Express> {
  if (cachedExpressApp) return cachedExpressApp;
  if (!initPromise) {
    initPromise = (async () => {
      const expressApp = express();
      const app = await NestFactory.create(AppModule, new ExpressAdapter(expressApp));
      configureApp(app);
      await app.init();
      cachedExpressApp = expressApp;
      return expressApp;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function handler(req: express.Request, res: express.Response) {
  const server = await getServer();
  return server(req, res);
}
