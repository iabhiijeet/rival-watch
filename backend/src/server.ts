import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { createRuntime } from './config/runtime.js';

const runtime = createRuntime(env);
try {
  await runtime.start();
} catch (error) {
  logger.fatal({ err: error }, 'API initialization failed; apply the database migrations first');
  await runtime.close();
  process.exit(1);
}
const server = createApp(env, runtime).listen(env.PORT, env.HOST, () => {
  logger.info(
    { host: env.HOST, port: env.PORT, mockContext: env.MOCK_CONTEXT, mockLlm: env.MOCK_LLM },
    'API listening',
  );
});

server.requestTimeout = 30_000;
server.headersTimeout = 10_000;
server.keepAliveTimeout = 5_000;

let shuttingDown = false;

function shutdown(reason: string, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ reason }, 'Shutting down API');

  const deadline = setTimeout(() => {
    server.closeAllConnections();
    process.exit(1);
  }, 10_000);
  deadline.unref();
  runtime.streams.close();
  const closed = new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  void Promise.all([closed, runtime.close()]).then(
    () => {
      clearTimeout(deadline);
      logger.flush(() => process.exit(exitCode));
    },
    (error: unknown) => {
      logger.error({ err: error }, 'API shutdown failed');
      process.exit(1);
    },
  );
}

server.on('error', (error) => {
  logger.fatal({ err: error }, 'HTTP server error');
  shutdown('serverError', 1);
});
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  shutdown('uncaughtException', 1);
});
process.on('unhandledRejection', (reason: unknown) => {
  logger.fatal({ err: reason }, 'Unhandled rejection');
  shutdown('unhandledRejection', 1);
});
