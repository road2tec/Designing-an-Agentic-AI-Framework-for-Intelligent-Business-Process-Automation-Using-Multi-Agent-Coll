import http from 'http';
import app from './app';
import { connectMongo, disconnectMongo } from './config/db';
import { env } from './config/env';
import { logger } from './config/logger';
import { attachSocketIO } from './socket';

let server: http.Server | null = null;
let closeSocket: (() => Promise<void>) | null = null;

async function start(): Promise<void> {
  try {
    await connectMongo();

    server = http.createServer(app);
    const sock = await attachSocketIO(server);
    closeSocket = sock.close;

    server.listen(env.PORT, '0.0.0.0', () => {
      logger.info(
        { host: '0.0.0.0', port: env.PORT },
        'RetailMind API Gateway is listening',
      );
    });
  } catch (err) {
    logger.fatal(
      { err: err instanceof Error ? err.message : 'Startup failure' },
      'Failed to start server',
    );
    process.exit(1);
  }
}

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down server');
  if (closeSocket) {
    await closeSocket();
  }
  if (server) {
    await new Promise<void>((resolve) => {
      server!.close(() => resolve());
    });
  }
  await disconnectMongo();
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

void start();
