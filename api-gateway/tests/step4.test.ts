import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import { env } from '../src/config/env';
import { Product } from '../src/models/Product';
import { PurchaseOrder } from '../src/models/PurchaseOrder';
import { Supplier } from '../src/models/Supplier';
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

describe('RetailMind API Gateway — Step 4 Procurement Routes', () => {
  it('Staff/Manager/Owner can list purchase orders and suppliers; Customer gets 403', async () => {
    const staff = await createUser('s4@retailmind.test', 'staff');
    const customer = await createUser('c4@retailmind.test', 'customer');

    const supplier = await Supplier.create({
      name: 'Deccan Agro Wholesale',
      contact: '+91-98201-11220',
      rating: 4.6,
      leadTimeDays: 2,
      isActive: true,
    });

    const product = await Product.create({
      sku: 'GRN-001',
      name: 'Aged Basmati Rice 5kg',
      category: 'Staples & Grains',
      description: 'Basmati rice',
      pricePaise: 62000,
      reorderPoint: 20,
      safetyStock: 10,
      isActive: true,
    });

    await PurchaseOrder.create({
      supplierId: supplier._id,
      items: [{ productId: product._id, quantity: 25, unitPricePaise: 45000 }],
      totalPaise: 25 * 45000,
      status: 'ordered',
      createdBy: staff._id,
    });

    const custToken = signToken(customer._id.toString(), 'customer');
    expect(
      (await request(app).get('/api/v1/purchase-orders').set('Authorization', `Bearer ${custToken}`)).status,
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/suppliers').set('Authorization', `Bearer ${custToken}`)).status,
    ).toBe(403);

    const staffToken = signToken(staff._id.toString(), 'staff');
    const poRes = await request(app)
      .get('/api/v1/purchase-orders')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(poRes.status).toBe(200);
    expect(poRes.body.data.purchaseOrders).toHaveLength(1);
    expect(poRes.body.data.purchaseOrders[0].totalPaise).toBe(1125000);

    const supRes = await request(app)
      .get('/api/v1/suppliers')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(supRes.status).toBe(200);
    expect(supRes.body.data.suppliers).toHaveLength(1);
  });
});
