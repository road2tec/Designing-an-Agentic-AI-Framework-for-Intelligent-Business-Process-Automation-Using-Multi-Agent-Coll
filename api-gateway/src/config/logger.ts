import pino from 'pino';
import { env } from './env';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.NODE_ENV === 'production' ? 'info' : 'debug',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'password',
      'passwordHash',
      'token',
      'JWT_SECRET',
      'MONGODB_URI',
      'REDIS_URL',
      'SEED_DEMO_PASSWORD',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'retailmind-api-gateway',
    env: env.NODE_ENV,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
