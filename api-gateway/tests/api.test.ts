import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import * as dbConfig from '../src/config/db';
import { env } from '../src/config/env';
import { Product } from '../src/models/Product';
import { Stock } from '../src/models/Stock';
import { StockLocation } from '../src/models/StockLocation';
import { User, UserRole } from '../src/models/User';

async function createTestUser(overrides: {
  name?: string;
  email: string;
  phone?: string;
  role: UserRole;
  password?: string;
  isActive?: boolean;
}) {
  const passwordHash = await bcrypt.hash(overrides.password ?? 'Password123', 10);
  return User.create({
    name: overrides.name ?? 'Test User',
    email: overrides.email,
    phone: overrides.phone ?? '+91-9800000000',
    role: overrides.role,
    passwordHash,
    isActive: overrides.isActive ?? true,
  });
}

function signToken(userId: string, role: UserRole, expiresIn: string | number = '24h'): string {
  return jwt.sign({ sub: userId, role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
  });
}

describe('RetailMind API Gateway — Step 1 Integration Tests', () => {
  describe('1-4. Registration & Login', () => {
    it('1. Registration works and always creates a customer', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Ananya Customer',
        email: 'ananya@example.com',
        phone: '+91-9811111111',
        password: 'Password123',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user.role).toBe('customer');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('2. Registration with a role field is rejected', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        phone: '+91-9811111112',
        password: 'Password123',
        role: 'owner',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('3. Duplicate email returns 409', async () => {
      await createTestUser({ email: 'dup@example.com', role: 'customer' });

      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Duplicate User',
        email: 'dup@example.com',
        phone: '+91-9811111113',
        password: 'Password123',
      });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('EMAIL_EXISTS');
    });

    it('4. Login works, and wrong email and wrong password give the same error', async () => {
      await createTestUser({
        email: 'login@example.com',
        role: 'customer',
        password: 'Password123',
      });

      const okRes = await request(app).post('/api/v1/auth/login').send({
        email: 'login@example.com',
        password: 'Password123',
      });
      expect(okRes.status).toBe(200);
      expect(okRes.body.success).toBe(true);
      expect(okRes.body.data.token).toEqual(expect.any(String));

      const wrongEmailRes = await request(app).post('/api/v1/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123',
      });
      const wrongPassRes = await request(app).post('/api/v1/auth/login').send({
        email: 'login@example.com',
        password: 'WrongPassword99',
      });

      expect(wrongEmailRes.status).toBe(401);
      expect(wrongPassRes.status).toBe(401);
      expect(wrongEmailRes.body.error.code).toBe(wrongPassRes.body.error.code);
      expect(wrongEmailRes.body.error.message).toBe(wrongPassRes.body.error.message);
    });
  });

  describe('5-9. Auth Tokens, RBAC & Disabled Users', () => {
    it('5. Missing, invalid and expired tokens return 401', async () => {
      const user = await createTestUser({ email: 'tok@example.com', role: 'customer' });

      const missingRes = await request(app).get('/api/v1/auth/me');
      expect(missingRes.status).toBe(401);

      const invalidRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer not-a-valid-jwt');
      expect(invalidRes.status).toBe(401);

      const expiredToken = signToken(user._id.toString(), 'customer', -10);
      const expiredRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
    });

    it('6. A customer cannot open inventory or user routes (403)', async () => {
      const customer = await createTestUser({ email: 'cust@example.com', role: 'customer' });
      const token = signToken(customer._id.toString(), 'customer');

      const invRes = await request(app)
        .get('/api/v1/inventory')
        .set('Authorization', `Bearer ${token}`);
      expect(invRes.status).toBe(403);

      const lowStockRes = await request(app)
        .get('/api/v1/inventory/low-stock')
        .set('Authorization', `Bearer ${token}`);
      expect(lowStockRes.status).toBe(403);

      const usersRes = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${token}`);
      expect(usersRes.status).toBe(403);
    });

    it('7. Staff can open inventory but not user management', async () => {
      const staff = await createTestUser({ email: 'staff@example.com', role: 'staff' });
      const token = signToken(staff._id.toString(), 'staff');

      const invRes = await request(app)
        .get('/api/v1/inventory')
        .set('Authorization', `Bearer ${token}`);
      expect(invRes.status).toBe(200);
      expect(invRes.body.success).toBe(true);

      const usersRes = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${token}`);
      expect(usersRes.status).toBe(403);
    });

    it('8. The owner can create a staff account', async () => {
      const owner = await createTestUser({ email: 'owner@example.com', role: 'owner' });
      const token = signToken(owner._id.toString(), 'owner');

      const res = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'New Staff',
          email: 'newstaff@example.com',
          phone: '+91-9822222222',
          password: 'StaffPassword1',
          role: 'staff',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('staff');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('9. A disabled user with an old valid token is blocked', async () => {
      const staff = await createTestUser({ email: 'active@example.com', role: 'staff' });
      const token = signToken(staff._id.toString(), 'staff');

      // Verify token works initially
      const firstRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(firstRes.status).toBe(200);

      // Disable user in DB
      await User.findByIdAndUpdate(staff._id, { isActive: false });

      const blockedRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(blockedRes.status).toBe(401);
      expect(blockedRes.body.error.code).toBe('ACCOUNT_DISABLED');
    });
  });

  describe('10-11. Owner Protection & Password Hash Security', () => {
    it('10. The last active owner cannot be disabled or demoted', async () => {
      const owner = await createTestUser({ email: 'lastowner@example.com', role: 'owner' });
      const token = signToken(owner._id.toString(), 'owner');

      const disableRes = await request(app)
        .patch(`/api/v1/users/${owner._id.toString()}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ isActive: false });

      expect(disableRes.status).toBe(409);
      expect(disableRes.body.error.code).toBe('LAST_OWNER_PROTECTION');

      const demoteRes = await request(app)
        .patch(`/api/v1/users/${owner._id.toString()}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ role: 'manager' });

      expect(demoteRes.status).toBe(409);
      expect(demoteRes.body.error.code).toBe('LAST_OWNER_PROTECTION');
    });

    it('11. The password hash never appears in any response', async () => {
      const owner = await createTestUser({ email: 'secowner@example.com', role: 'owner' });
      const ownerToken = signToken(owner._id.toString(), 'owner');

      const regRes = await request(app).post('/api/v1/auth/register').send({
        name: 'Sec Customer',
        email: 'seccust@example.com',
        phone: '+91-9833333333',
        password: 'Password123',
      });
      expect(JSON.stringify(regRes.body)).not.toContain('passwordHash');

      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: 'seccust@example.com',
        password: 'Password123',
      });
      expect(JSON.stringify(loginRes.body)).not.toContain('passwordHash');

      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${loginRes.body.data.token}`);
      expect(JSON.stringify(meRes.body)).not.toContain('passwordHash');

      const usersRes = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(JSON.stringify(usersRes.body)).not.toContain('passwordHash');
    });
  });

  describe('12. Low-Stock Calculation & Product Privacy', () => {
    it('12. Low-stock calculation is correct at, below and above the reorder point', async () => {
      const staff = await createTestUser({ email: 'invstaff@example.com', role: 'staff' });
      const staffToken = signToken(staff._id.toString(), 'staff');

      const customer = await createTestUser({ email: 'prodcust@example.com', role: 'customer' });
      const custToken = signToken(customer._id.toString(), 'customer');

      const [store, warehouse] = await StockLocation.insertMany([
        { name: 'Main Store', type: 'store' },
        { name: 'Warehouse', type: 'warehouse' },
      ]);

      const [belowProd, atProd, aboveProd] = await Product.insertMany([
        {
          sku: 'TEST-BELOW',
          name: 'Below Reorder Item',
          category: 'Staples',
          description: 'Test product below reorder point',
          pricePaise: 10000,
          reorderPoint: 10,
          safetyStock: 5,
          isActive: true,
        },
        {
          sku: 'TEST-AT',
          name: 'At Reorder Item',
          category: 'Staples',
          description: 'Test product at reorder point',
          pricePaise: 15000,
          reorderPoint: 10,
          safetyStock: 5,
          isActive: true,
        },
        {
          sku: 'TEST-ABOVE',
          name: 'Above Reorder Item',
          category: 'Staples',
          description: 'Test product above reorder point',
          pricePaise: 20000,
          reorderPoint: 10,
          safetyStock: 5,
          isActive: true,
        },
      ]);

      await Stock.insertMany([
        // Below: 3 + 4 = 7 <= 10
        { productId: belowProd!._id, locationId: store!._id, quantity: 3 },
        { productId: belowProd!._id, locationId: warehouse!._id, quantity: 4 },
        // At: 4 + 6 = 10 <= 10
        { productId: atProd!._id, locationId: store!._id, quantity: 4 },
        { productId: atProd!._id, locationId: warehouse!._id, quantity: 6 },
        // Above: 5 + 6 = 11 > 10
        { productId: aboveProd!._id, locationId: store!._id, quantity: 5 },
        { productId: aboveProd!._id, locationId: warehouse!._id, quantity: 6 },
      ]);

      const invRes = await request(app)
        .get('/api/v1/inventory')
        .set('Authorization', `Bearer ${staffToken}`);

      expect(invRes.status).toBe(200);
      const items = invRes.body.data.inventory as Array<{
        sku: string;
        totalStock: number;
        lowStock: boolean;
      }>;
      const bySku = new Map(items.map((i) => [i.sku, i]));

      expect(bySku.get('TEST-BELOW')?.totalStock).toBe(7);
      expect(bySku.get('TEST-BELOW')?.lowStock).toBe(true);

      expect(bySku.get('TEST-AT')?.totalStock).toBe(10);
      expect(bySku.get('TEST-AT')?.lowStock).toBe(true);

      expect(bySku.get('TEST-ABOVE')?.totalStock).toBe(11);
      expect(bySku.get('TEST-ABOVE')?.lowStock).toBe(false);

      const lowRes = await request(app)
        .get('/api/v1/inventory/low-stock')
        .set('Authorization', `Bearer ${staffToken}`);

      expect(lowRes.status).toBe(200);
      const lowSkus = (lowRes.body.data.inventory as Array<{ sku: string }>).map(
        (i) => i.sku,
      );
      expect(lowSkus).toContain('TEST-BELOW');
      expect(lowSkus).toContain('TEST-AT');
      expect(lowSkus).not.toContain('TEST-ABOVE');

      // Customer product endpoint must not expose internal stock or supplier details
      const prodRes = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${custToken}`);
      expect(prodRes.status).toBe(200);
      const firstProd = prodRes.body.data.products[0];
      expect(firstProd.reorderPoint).toBeUndefined();
      expect(firstProd.safetyStock).toBeUndefined();
      expect(firstProd.preferredSupplierId).toBeUndefined();
      expect(firstProd.totalStock).toBeUndefined();
    });
  });

  describe('13. Health Check', () => {
    it('13. /health returns 200 when healthy and 503 when a dependency is down', async () => {
      const healthyRes = await request(app).get('/health');
      expect(healthyRes.status).toBe(200);
      expect(healthyRes.body.success).toBe(true);
      expect(healthyRes.body.data.mongodb.status).toBe('up');

      // Simulate MongoDB down via checkMongoHealth spy
      const mongoHealthSpy = jest
        .spyOn(dbConfig, 'checkMongoHealth')
        .mockResolvedValueOnce({ status: 'down' });
      const downMongoRes = await request(app).get('/health');
      expect(downMongoRes.status).toBe(503);
      expect(downMongoRes.body.success).toBe(false);
      expect(downMongoRes.body.data.mongodb.status).toBe('down');
      mongoHealthSpy.mockRestore();
    });
  });
});
