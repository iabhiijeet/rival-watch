import { pino } from 'pino';

import { env } from './env.js';

export const logger = pino({
  name: 'rivalwatch-api',
  level: env.LOG_LEVEL,
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    censor: '[REDACTED]',
  },
  serializers: { err: pino.stdSerializers.err },
});
