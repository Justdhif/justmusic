import { config as loadDotenv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

loadDotenv({
  path: resolve(dirname(fileURLToPath(import.meta.url)), '../.env'),
});

const { createApp } = await import('./bootstrap.js');

async function bootstrap() {
  const app = await createApp();
  await app.listen(process.env.PORT ?? 3001);
}
await bootstrap();
