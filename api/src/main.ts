import { config as loadDotenv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureApp } from './bootstrap.js';

loadDotenv({
  path: resolve(dirname(fileURLToPath(import.meta.url)), '../.env'),
});

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  configureApp(app);
  const defaultPort = process.env.VERCEL ? 3000 : 3001;
  await app.listen(process.env.PORT ?? defaultPort);
}
await bootstrap();
