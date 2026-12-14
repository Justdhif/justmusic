import { config as loadDotenv } from 'dotenv';
import { resolve } from 'node:path';
import { createApp } from './app.js';

loadDotenv({ path: resolve(process.cwd(), '.env') });

const port = Number(process.env.PORT ?? 3002);
createApp().listen(port, () => {
  console.log(`JustMusic Express API listening on port ${port}`);
});
