import 'express';
import { createApp } from './dist/bootstrap.js';

const app = await createApp();
await app.init();

export default app.getHttpAdapter().getInstance();
