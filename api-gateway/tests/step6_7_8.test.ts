import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import { env } from '../src/config/env';
import { AuditLog } from '../src/models/AuditLog';
import { Notification } from '../src/models/Notification';
import { Policy } from '../src/models/Policy';
import { Product } from '../src/models/Product';
import { User, UserRole } from '../src/models/User';

async function createUser(email: string, role: UserRole) {
  const passwordHash = await bcrypt.hash('Password123', 10);
  return User.create({
    name: `Test ${role}`,
    email,
    phone: '+91-9810000000',
    role,
    passwordHash,
    isActive: true,
  });
}

function signToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '24h',
  });
}

describe('RetailMind API Gateway — Steps 6-8 Customer, Analytics, Policies & Notifications', () => {
  it('Customer places order and views notifications; Manager/Owner access analytics and policies', async () => {
    const customer = await createUser('c6@retailmind.test', 'customer');
    const staff = await createUser('s6@retailmind.test', 'staff');
    const owner = await createUser('o6@retailmind.test', 'owner');

    const product = await Product.create({
      sku: 'GRN-100',
      name: 'Basmati Rice',
      category: 'Staples',
      description: 'Rice',
      pricePaise: 40000,
      reorderPoint: 10,
      safetyStock: 5,
      isActive: true,
    });

    await Policy.create({
      key: 'refund_limit_paise',
      value: 200000,
      updatedBy: owner._id,
    });

    await Notification.create({
      userId: customer._id,
      title: 'Welcome',
      body: 'Your account is ready',
      type: 'info',
      isRead: false,
    });

    const custToken = signToken(customer._id.toString(), 'customer');
    const staffToken = signToken(staff._id.toString(), 'staff');
    const ownerToken = signToken(owner._id.toString(), 'owner');

    // Customer places order (server computes totalPaise = 2 * 40000 = 80000)
    const ordRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ items: [{ productId: product._id.toString(), quantity: 2 }] });
    expect(ordRes.status).toBe(201);
    expect(ordRes.body.data.order.totalPaise).toBe(80000);

    // Customer views and marks notification read
    const notifRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${custToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.meta.unreadCount).toBe(1);

    // Staff & customer cannot open analytics or policies
    expect(
      (await request(app).get('/api/v1/analytics/overview').set('Authorization', `Bearer ${staffToken}`)).status,
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/policies').set('Authorization', `Bearer ${custToken}`)).status,
    ).toBe(403);

    // Owner opens analytics and updates policy -> audit log created
    const analyticsRes = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(analyticsRes.status).toBe(200);

    const polRes = await request(app)
      .patch('/api/v1/policies/refund_limit_paise')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ value: 250000 });
    expect(polRes.status).toBe(200);
    expect(polRes.body.data.policy.value).toBe(250000);
    expect(await AuditLog.countDocuments({ action: 'policy_updated' })).toBe(1);
  });
});
