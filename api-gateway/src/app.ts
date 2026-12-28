import crypto from 'crypto';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, getCorsOrigins } from './config/env';
import { getHealth } from './controllers/health.controller';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimit';
import agentRoutes from './routes/agent.routes';
import analyticsRoutes from './routes/analytics.routes';
import approvalRoutes from './routes/approval.routes';
import auditRoutes from './routes/audit.routes';
import authRoutes from './routes/auth.routes';
import inventoryRoutes from './routes/inventory.routes';
import notificationRoutes from './routes/notification.routes';
import orderRoutes from './routes/order.routes';
import policyRoutes from './routes/policy.routes';
import productRoutes from './routes/product.routes';
import purchaseOrderRoutes from './routes/purchaseOrder.routes';
import returnRoutes from './routes/return.routes';
import supplierRoutes from './routes/supplier.routes';
import taskRoutes from './routes/task.routes';
import userRoutes from './routes/user.routes';
import { emitSocketEvent, PubSubEventMessage } from './socket';

const app = express();

app.set('trust proxy', 1);

app.use(helmet());

const allowedOrigins = getCorsOrigins();
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: '1mb' }));

app.get('/health', getHealth);

app.post('/internal/socket-events', (req, res) => {
  const provided = req.header('x-internal-service-key') ?? '';
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(env.INTERNAL_SERVICE_KEY, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Invalid internal key', details: [] },
    });
    return;
  }
  emitSocketEvent(req.body as PubSubEventMessage);
  res.status(200).json({ success: true });
});

app.use('/api/v1', apiRateLimiter);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/inventory', inventoryRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/tasks', taskRoutes);
app.use('/api/v1/agents', agentRoutes);
app.use('/api/v1/approvals', approvalRoutes);
app.use('/api/v1/audit-logs', auditRoutes);
app.use('/api/v1/purchase-orders', purchaseOrderRoutes);
app.use('/api/v1/suppliers', supplierRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/returns', returnRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/policies', policyRoutes);
app.use('/api/v1/notifications', notificationRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
