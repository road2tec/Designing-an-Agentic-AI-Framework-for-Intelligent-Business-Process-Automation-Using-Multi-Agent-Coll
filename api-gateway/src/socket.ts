import http from 'http';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { env, getCorsOrigins } from './config/env';
import { logger } from './config/logger';
import { User, UserRole } from './models/User';

interface SocketUserData {
  userId: string;
  role: UserRole;
  exp?: number;
}

export interface PubSubEventMessage {
  channel: 'task:event' | 'task:updated' | 'approval:created' | 'approval:updated';
  userId?: string;
  roleRoom?: string;
  payload: Record<string, unknown>;
}

let activeIo: SocketIOServer | null = null;

export function routePubSubMessage(io: SocketIOServer, msg: PubSubEventMessage): void {
  if (msg.channel === 'task:event' || msg.channel === 'task:updated') {
    if (msg.userId) {
      io.to(`user:${msg.userId}`).emit(msg.channel, msg.payload);
    }
    return;
  }

  if (msg.channel === 'approval:created' || msg.channel === 'approval:updated') {
    io.to('role:manager').emit(msg.channel, msg.payload);
  }
}

export function emitSocketEvent(msg: PubSubEventMessage): void {
  if (activeIo) {
    routePubSubMessage(activeIo, msg);
  }
}

export async function attachSocketIO(
  httpServer: http.Server,
): Promise<{ io: SocketIOServer; close: () => Promise<void> }> {
  const allowedOrigins = getCorsOrigins();
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    },
  });

  activeIo = io;

  io.use(async (socket: Socket, next) => {
    try {
      const authToken =
        (socket.handshake.auth?.token as string | undefined) ??
        socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

      if (!authToken) {
        next(new Error('Authentication token is missing'));
        return;
      }

      const verified = jwt.verify(authToken, env.JWT_SECRET, {
        algorithms: ['HS256'],
      });
      if (typeof verified === 'string' || !verified.sub) {
        next(new Error('Invalid authentication token'));
        return;
      }

      const user = await User.findById(verified.sub);
      if (!user || !user.isActive) {
        next(new Error('User account is disabled or not found'));
        return;
      }

      const data: SocketUserData = {
        userId: user._id.toString(),
        role: user.role,
        exp: typeof verified.exp === 'number' ? verified.exp : undefined,
      };
      socket.data = data;
      next();
    } catch {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userData = socket.data as SocketUserData;
    void socket.join(`user:${userData.userId}`);
    void socket.join(`role:${userData.role}`);

    socket.on('join', () => {
      logger.warn({ userId: userData.userId }, 'Blocked client room join attempt');
    });
  });

  const authCheckInterval = setInterval(() => {
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [, socket] of io.sockets.sockets) {
      const data = socket.data as SocketUserData | undefined;
      if (!data) continue;
      if (data.exp && data.exp <= nowSec) {
        socket.disconnect(true);
        continue;
      }
      void User.findById(data.userId)
        .select('isActive')
        .then((u) => {
          if (!u || !u.isActive) {
            socket.disconnect(true);
          }
        })
        .catch(() => {});
    }
  }, 30000);
  authCheckInterval.unref();

  return {
    io,
    close: async () => {
      clearInterval(authCheckInterval);
      activeIo = null;
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });
    },
  };
}
