import express from 'express';
import { createApp } from './dist/bootstrap.js';

const nestApp = await createApp();
await nestApp.init();

const app = express();
app.use(nestApp.getHttpAdapter().getInstance());

export default app;
