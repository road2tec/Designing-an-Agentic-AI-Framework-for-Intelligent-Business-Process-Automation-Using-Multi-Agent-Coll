import bcrypt from 'bcrypt';
import { connectMongo, disconnectMongo } from '../config/db';
import { env } from '../config/env';
import {
  Expense,
  KnowledgeChunk,
  Order,
  Policy,
  Product,
  SalesDaily,
  Shipment,
  Stock,
  StockLocation,
  Supplier,
  SupplierProduct,
  User,
} from '../models';
import {
  createSeededRng,
  SEED_KNOWLEDGE_CHUNKS,
  SEED_PRODUCTS,
  SEED_SUPPLIERS,
} from './data';

const BCRYPT_COST = 12;

function utcDayOffset(daysOffset: number): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysOffset, 0, 0, 0, 0),
  );
}

async function runSeed(): Promise<void> {
  if (env.NODE_ENV === 'production') {
    console.error('Refusing to run seed script when NODE_ENV is production.');
    process.exit(1);
  }

  const isReset = process.argv.includes('--reset');
  const rng = createSeededRng(20261224);

  await connectMongo();

  try {
    const existingUsers = await User.countDocuments();
    const existingProducts = await Product.countDocuments();

    if ((existingUsers > 0 || existingProducts > 0) && !isReset) {
      console.log(
        `Database "${env.MONGODB_DB_NAME}" already contains data (users=${existingUsers}, products=${existingProducts}). Pass --reset to wipe and re-seed: npm run seed -- --reset`,
      );
      return;
    }

    if (isReset) {
      await Promise.all([
        User.deleteMany({}),
        Product.deleteMany({}),
        StockLocation.deleteMany({}),
        Stock.deleteMany({}),
        Supplier.deleteMany({}),
        SupplierProduct.deleteMany({}),
        Order.deleteMany({}),
        Shipment.deleteMany({}),
        SalesDaily.deleteMany({}),
        Expense.deleteMany({}),
        Policy.deleteMany({}),
        KnowledgeChunk.deleteMany({}),
      ]);
      console.log(`Cleared existing collections in "${env.MONGODB_DB_NAME}".`);
    }

    // 1. Users (4 demo users + 1 extra customer)
    const passwordHash = await bcrypt.hash(env.SEED_DEMO_PASSWORD, BCRYPT_COST);
    const users = await User.insertMany([
      {
        name: 'Aarav Sharma',
        email: 'owner@retailmind.test',
        phone: '+91-98100-00001',
        role: 'owner',
        passwordHash,
        isActive: true,
      },
      {
        name: 'Priya Nair',
        email: 'manager@retailmind.test',
        phone: '+91-98100-00002',
        role: 'manager',
        passwordHash,
        isActive: true,
      },
      {
        name: 'Rohan Verma',
        email: 'staff@retailmind.test',
        phone: '+91-98100-00003',
        role: 'staff',
        passwordHash,
        isActive: true,
      },
      {
        name: 'Ananya Iyer',
        email: 'customer@retailmind.test',
        phone: '+91-98100-00004',
        role: 'customer',
        passwordHash,
        isActive: true,
      },
      {
        name: 'Vikram Patel',
        email: 'customer2@retailmind.test',
        phone: '+91-98100-00005',
        role: 'customer',
        passwordHash,
        isActive: true,
      },
    ]);

    const ownerUser = users[0]!;
    const customer1 = users[3]!;
    const customer2 = users[4]!;

    // 2. Stock Locations
    const locations = await StockLocation.insertMany([
      { name: 'Main Store', type: 'store' },
      { name: 'Warehouse', type: 'warehouse' },
    ]);
    const mainStore = locations[0]!;
    const warehouse = locations[1]!;

    // 3. Suppliers
    const suppliers = await Supplier.insertMany(
      SEED_SUPPLIERS.map((s) => ({ ...s, isActive: true })),
    );

    // 4. Products
    const products = await Product.insertMany(
      SEED_PRODUCTS.map((p, idx) => ({
        ...p,
        preferredSupplierId: suppliers[idx % suppliers.length]!._id,
        isActive: true,
      })),
    );

    // 5. Supplier Products (at least 3 supplier prices per product)
    const supplierProductDocs: Array<{
      supplierId: typeof suppliers[number]['_id'];
      productId: typeof products[number]['_id'];
      unitPricePaise: number;
    }> = [];

    for (let i = 0; i < products.length; i++) {
      const product = products[i]!;
      for (let offset = 0; offset < 3; offset++) {
        const supplier = suppliers[(i + offset) % suppliers.length]!;
        const marginFactor = 0.72 + offset * 0.04 + rng() * 0.03;
        supplierProductDocs.push({
          supplierId: supplier._id,
          productId: product._id,
          unitPricePaise: Math.max(100, Math.round(product.pricePaise * marginFactor)),
        });
      }
    }
    await SupplierProduct.insertMany(supplierProductDocs);

    // 6. Stock: exactly 5 products at or below reorderPoint, 35 strictly above
    const lowStockIndices = new Set([0, 8, 14, 21, 34]);
    const stockDocs: Array<{
      productId: typeof products[number]['_id'];
      locationId: typeof mainStore._id;
      quantity: number;
    }> = [];

    for (let i = 0; i < products.length; i++) {
      const product = products[i]!;
      if (lowStockIndices.has(i)) {
        // Put 2 below reorderPoint and 3 right at or slightly below reorderPoint
        const targetTotal =
          i === 0 ? product.reorderPoint : Math.max(1, product.reorderPoint - (i % 5) - 1);
        const storeQty = Math.floor(targetTotal * 0.4);
        const whQty = targetTotal - storeQty;
        stockDocs.push(
          { productId: product._id, locationId: mainStore._id, quantity: storeQty },
          { productId: product._id, locationId: warehouse._id, quantity: whQty },
        );
      } else {
        const extra = 15 + Math.floor(rng() * 45);
        const targetTotal = product.reorderPoint + extra;
        const storeQty = Math.floor(targetTotal * 0.35);
        const whQty = targetTotal - storeQty;
        stockDocs.push(
          { productId: product._id, locationId: mainStore._id, quantity: storeQty },
          { productId: product._id, locationId: warehouse._id, quantity: whQty },
        );
      }
    }
    await Stock.insertMany(stockDocs);

    // 7. 90 days of sales_daily (-90 to -1) with weekend bump & yesterday sharp drop
    const salesDocs: Array<{
      date: Date;
      productId: typeof products[number]['_id'];
      unitsSold: number;
      revenuePaise: number;
    }> = [];
    const expenseDocs: Array<{
      date: Date;
      category: string;
      amountPaise: number;
    }> = [];

    const expenseCategories = ['Utilities', 'Staff Wages', 'Logistics', 'Packaging', 'Store Maintenance'];

    for (let d = -90; d <= -1; d++) {
      const date = utcDayOffset(d);
      const dayOfWeek = date.getUTCDay(); // 0 = Sun, 6 = Sat
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isYesterday = d === -1;

      for (let pIdx = 0; pIdx < products.length; pIdx++) {
        const product = products[pIdx]!;
        let unitsSold: number;

        if (isYesterday) {
          // Sharp drop: mostly 0 or 1 unit across all products -> z-score well below -2.5
          unitsSold = pIdx % 5 === 0 ? 1 : 0;
        } else {
          const baseUnits = 4 + Math.floor(rng() * 5); // 4..8 units
          unitsSold = isWeekend ? Math.round(baseUnits * 1.25) : baseUnits;
        }

        salesDocs.push({
          date,
          productId: product._id,
          unitsSold,
          revenuePaise: unitsSold * product.pricePaise,
        });
      }

      const expCat = expenseCategories[Math.abs(d) % expenseCategories.length]!;
      const expAmount = (1500 + Math.floor(rng() * 2500)) * 100;
      expenseDocs.push({
        date,
        category: expCat,
        amountPaise: expAmount,
      });
    }

    await SalesDaily.insertMany(salesDocs);
    await Expense.insertMany(expenseDocs);

    // 8. 60 orders with different statuses & matching shipments
    // Includes 1 delivered order ~Rs. 800 (80,000 paise) and 1 delivered order ~Rs. 3,500 (350,000 paise)
    const statuses = ['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'] as const;
    const channels = ['app', 'store', 'web'] as const;
    const couriers = ['Delhivery Local', 'BlueDart Express', 'Store Rider'];

    const ordersToInsert: Array<{
      orderNumber: string;
      customerId: typeof customer1._id;
      items: Array<{
        productId: typeof products[number]['_id'];
        name: string;
        quantity: number;
        unitPricePaise: number;
      }>;
      channel: typeof channels[number];
      status: typeof statuses[number];
      totalPaise: number;
      createdAt: Date;
      updatedAt: Date;
    }> = [];

    // Order #1: Delivered ~Rs. 800 (exact 80,000 paise: 4 x 200? Let's use real seeded products!)
    // GRN-001 (62000) + SPC-002 (9500) + SPC-004 (8500) = 80,000 paise = Rs. 800.00
    const p800a = products[0]!; // 62000
    const p800b = products[21]!; // 9500
    const p800c = products[23]!; // 8500
    const recentDate1 = utcDayOffset(-2);
    ordersToInsert.push({
      orderNumber: 'ORD-2026-0001',
      customerId: customer1._id,
      items: [
        { productId: p800a._id, name: p800a.name, quantity: 1, unitPricePaise: p800a.pricePaise },
        { productId: p800b._id, name: p800b.name, quantity: 1, unitPricePaise: p800b.pricePaise },
        { productId: p800c._id, name: p800c.name, quantity: 1, unitPricePaise: p800c.pricePaise },
      ],
      channel: 'app',
      status: 'delivered',
      totalPaise: p800a.pricePaise + p800b.pricePaise + p800c.pricePaise, // 80000 paise (Rs. 800)
      createdAt: recentDate1,
      updatedAt: recentDate1,
    });

    // Order #2: Delivered ~Rs. 3,500 (350,000 paise)
    // 5 x GRN-001 (62000 * 5 = 310000) + 2 x SPC-001 (6500 * 2 = 13000) + 1 x BEV-001 (24000) + 1 x SPC-006 (2800) = 349,800 paise (Rs. 3,498.00)
    const p3500a = products[0]!; // 62000
    const p3500b = products[20]!; // 6500
    const p3500c = products[27]!; // 24000
    const p3500d = products[25]!; // 2800
    const recentDate2 = utcDayOffset(-3);
    ordersToInsert.push({
      orderNumber: 'ORD-2026-0002',
      customerId: customer1._id,
      items: [
        { productId: p3500a._id, name: p3500a.name, quantity: 5, unitPricePaise: p3500a.pricePaise },
        { productId: p3500b._id, name: p3500b.name, quantity: 2, unitPricePaise: p3500b.pricePaise },
        { productId: p3500c._id, name: p3500c.name, quantity: 1, unitPricePaise: p3500c.pricePaise },
        { productId: p3500d._id, name: p3500d.name, quantity: 1, unitPricePaise: p3500d.pricePaise },
      ],
      channel: 'app',
      status: 'delivered',
      totalPaise: 5 * p3500a.pricePaise + 2 * p3500b.pricePaise + p3500c.pricePaise + p3500d.pricePaise,
      createdAt: recentDate2,
      updatedAt: recentDate2,
    });

    // Remaining 58 orders
    for (let i = 3; i <= 60; i++) {
      const cust = i % 3 === 0 ? customer2._id : customer1._id;
      const status = statuses[i % statuses.length]!;
      const channel = channels[i % channels.length]!;
      const daysAgo = -1 * (1 + Math.floor(rng() * 60));
      const orderDate = utcDayOffset(daysAgo);

      const itemCount = 1 + (i % 3);
      const items = [];
      let totalPaise = 0;
      for (let j = 0; j < itemCount; j++) {
        const prod = products[(i * 3 + j * 7) % products.length]!;
        const qty = 1 + ((i + j) % 3);
        items.push({
          productId: prod._id,
          name: prod.name,
          quantity: qty,
          unitPricePaise: prod.pricePaise,
        });
        totalPaise += qty * prod.pricePaise;
      }

      ordersToInsert.push({
        orderNumber: `ORD-2026-${String(i).padStart(4, '0')}`,
        customerId: cust,
        items,
        channel,
        status,
        totalPaise,
        createdAt: orderDate,
        updatedAt: orderDate,
      });
    }

    const insertedOrders = await Order.insertMany(ordersToInsert);

    const shipmentStatusMap = {
      pending: 'label_created',
      confirmed: 'label_created',
      packed: 'in_transit',
      shipped: 'out_for_delivery',
      delivered: 'delivered',
      cancelled: 'cancelled',
    } as const;

    const shipmentsToInsert = insertedOrders.map((ord, idx) => ({
      orderId: ord._id,
      courier: couriers[idx % couriers.length]!,
      trackingNo: `TRK-${String(100000 + idx)}`,
      status: shipmentStatusMap[ord.status],
      eta: new Date(ord.createdAt.getTime() + 2 * 24 * 60 * 60 * 1000),
    }));
    await Shipment.insertMany(shipmentsToInsert);

    // 9. Policies
    await Policy.insertMany([
      { key: 'refund_limit_paise', value: 200000, updatedBy: ownerUser._id },
      { key: 'test_action_limit', value: 200000, updatedBy: ownerUser._id },
      { key: 'po_approval_required', value: true, updatedBy: ownerUser._id },
      { key: 'approval_timeout_hours', value: 24, updatedBy: ownerUser._id },
    ]);

    // 10. Knowledge Chunks
    await KnowledgeChunk.insertMany(SEED_KNOWLEDGE_CHUNKS);

    // Print counts
    console.log(`\nSeeded database "${env.MONGODB_DB_NAME}" successfully:`);
    console.log(`- users: ${await User.countDocuments()}`);
    console.log(`- products: ${await Product.countDocuments()}`);
    console.log(`- stock_locations: ${await StockLocation.countDocuments()}`);
    console.log(`- stock: ${await Stock.countDocuments()}`);
    console.log(`- suppliers: ${await Supplier.countDocuments()}`);
    console.log(`- supplier_products: ${await SupplierProduct.countDocuments()}`);
    console.log(`- orders: ${await Order.countDocuments()}`);
    console.log(`- shipments: ${await Shipment.countDocuments()}`);
    console.log(`- sales_daily: ${await SalesDaily.countDocuments()}`);
    console.log(`- expenses: ${await Expense.countDocuments()}`);
    console.log(`- policies: ${await Policy.countDocuments()}`);
    console.log(`- knowledge_chunks: ${await KnowledgeChunk.countDocuments()}`);

    // Automatic verification 1: 5 low-stock products
    const lowStockProducts = await Product.aggregate<{
      sku: string;
      name: string;
      reorderPoint: number;
      totalStock: number;
    }>([
      {
        $lookup: {
          from: 'stock',
          localField: '_id',
          foreignField: 'productId',
          as: 'stocks',
        },
      },
      {
        $addFields: {
          totalStock: { $sum: '$stocks.quantity' },
        },
      },
      {
        $match: {
          $expr: { $lte: ['$totalStock', '$reorderPoint'] },
        },
      },
      {
        $project: { _id: 0, sku: 1, name: 1, reorderPoint: 1, totalStock: 1 },
      },
      { $sort: { sku: 1 } },
    ]);

    console.log(`\nVerification — Low-stock products (count=${lowStockProducts.length}):`);
    for (const item of lowStockProducts) {
      console.log(
        `  * ${item.sku} (${item.name}): totalStock=${item.totalStock}, reorderPoint=${item.reorderPoint}`,
      );
    }

    // Automatic verification 2: Yesterday's sales-drop z-score vs previous 30 days
    const yesterdayDate = utcDayOffset(-1);
    const windowStart = utcDayOffset(-31);

    const dailyTotals = await SalesDaily.aggregate<{
      _id: Date;
      totalRevenuePaise: number;
      totalUnits: number;
    }>([
      { $match: { date: { $gte: windowStart, $lte: yesterdayDate } } },
      {
        $group: {
          _id: '$date',
          totalRevenuePaise: { $sum: '$revenuePaise' },
          totalUnits: { $sum: '$unitsSold' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const yesterdayEntry = dailyTotals.find(
      (d) => d._id.getTime() === yesterdayDate.getTime(),
    );
    const prev30Entries = dailyTotals.filter(
      (d) => d._id.getTime() < yesterdayDate.getTime(),
    );

    const revValues = prev30Entries.map((d) => d.totalRevenuePaise);
    const meanRev = revValues.reduce((sum, v) => sum + v, 0) / revValues.length;
    const varianceRev =
      revValues.reduce((sum, v) => sum + (v - meanRev) ** 2, 0) / revValues.length;
    const stdRev = Math.sqrt(varianceRev);
    const yesterdayRev = yesterdayEntry?.totalRevenuePaise ?? 0;
    const zScore = stdRev > 0 ? (yesterdayRev - meanRev) / stdRev : 0;

    console.log(
      `\nVerification — Yesterday sales-drop z-score (vs prior ${prev30Entries.length} days):`,
    );
    console.log(
      `  * Yesterday revenue: Rs. ${(yesterdayRev / 100).toFixed(2)} | 30-day mean: Rs. ${(meanRev / 100).toFixed(2)} | z-score: ${zScore.toFixed(2)}`,
    );
  } finally {
    await disconnectMongo();
  }
}

void runSeed().catch((err) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
