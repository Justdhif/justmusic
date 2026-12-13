import serverless from 'serverless-http';
import { createApp } from '../../dist/bootstrap.js';

let cachedHandler: ReturnType<typeof serverless> | null = null;

async function getHandler() {
  if (!cachedHandler) {
    const app = await createApp();
    await app.init();
    const expressApp = app.getHttpAdapter().getInstance();
    cachedHandler = serverless(expressApp);
  }
  return cachedHandler;
}

export const handler = async (event: unknown, context: unknown) => {
  context && ((context as { callbackWaitsForEmptyEventLoop?: boolean }).callbackWaitsForEmptyEventLoop = false);
  const fn = await getHandler();
  return fn(event as never, context as never);
};
