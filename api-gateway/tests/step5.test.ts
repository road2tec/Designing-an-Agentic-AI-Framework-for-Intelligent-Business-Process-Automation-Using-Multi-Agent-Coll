import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import { env } from '../src/config/env';
import { Order } from '../src/models/Order';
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

describe('RetailMind API Gateway — Step 5 Orders & Fulfilment Routes', () => {
  it('Staff sees all orders and updates status; customer sees only own orders', async () => {
    const staff = await createUser('s5@retailmind.test', 'staff');
    const cust1 = await createUser('c5a@retailmind.test', 'customer');
    const cust2 = await createUser('c5b@retailmind.test', 'customer');

    const product = await Product.create({
      sku: 'GRN-001',
      name: 'Basmati Rice',
      category: 'Staples',
      description: 'Rice',
      pricePaise: 50000,
      reorderPoint: 10,
      safetyStock: 5,
      isActive: true,
    });

    const ord1 = await Order.create({
      orderNumber: 'ORD-2026-9001',
      customerId: cust1._id,
      items: [{ productId: product._id, name: product.name, quantity: 1, unitPricePaise: 50000 }],
      channel: 'app',
      status: 'pending',
      totalPaise: 50000,
    });

    const ord2 = await Order.create({
      orderNumber: 'ORD-2026-9002',
      customerId: cust2._id,
      items: [{ productId: product._id, name: product.name, quantity: 2, unitPricePaise: 50000 }],
      channel: 'app',
      status: 'pending',
      totalPaise: 100000,
    });

    const cust1Token = signToken(cust1._id.toString(), 'customer');
    const cust1List = await request(app)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${cust1Token}`);
    expect(cust1List.status).toBe(200);
    expect(cust1List.body.data.orders).toHaveLength(1);
    expect(cust1List.body.data.orders[0].orderNumber).toBe('ORD-2026-9001');

    // Customer 1 cannot read Customer 2's order
    const forbiddenRes = await request(app)
      .get(`/api/v1/orders/${ord2._id.toString()}`)
      .set('Authorization', `Bearer ${cust1Token}`);
    expect(forbiddenRes.status).toBe(403);

    // Staff sees both orders and can update status
    const staffToken = signToken(staff._id.toString(), 'staff');
    const staffList = await request(app)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffList.status).toBe(200);
    expect(staffList.body.data.orders).toHaveLength(2);

    const patchRes = await request(app)
      .patch(`/api/v1/orders/${ord1._id.toString()}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'packed' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.order.status).toBe('packed');
  });
});
