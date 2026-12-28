import { FilterQuery, Types } from 'mongoose';
import { IOrder, Order, OrderStatus } from '../models/Order';
import { Product } from '../models/Product';
import { Shipment } from '../models/Shipment';
import { UserRole } from '../models/User';
import { AppError } from '../utils/errors';
import { paiseToRupees } from '../utils/money';

export async function listOrders(query: {
  requesterId: string;
  requesterRole: UserRole;
  status?: OrderStatus;
  page: number;
  limit: number;
}) {
  const filter: FilterQuery<IOrder> = {};
  if (query.requesterRole === 'customer') {
    filter.customerId = new Types.ObjectId(query.requesterId);
  }
  if (query.status) {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
    Order.countDocuments(filter),
  ]);

  const orderIds = orders.map((o) => o._id);
  const shipments = await Shipment.find({ orderId: { $in: orderIds } });
  const shipmentByOrder = new Map(shipments.map((s) => [s.orderId.toString(), s]));

  const items = orders.map((o) => {
    const ship = shipmentByOrder.get(o._id.toString());
    return {
      id: o._id.toString(),
      orderNumber: o.orderNumber,
      customerId: o.customerId.toString(),
      items: o.items,
      channel: o.channel,
      status: o.status,
      totalPaise: o.totalPaise,
      totalRupees: paiseToRupees(o.totalPaise),
      shipment: ship
        ? {
            id: ship._id.toString(),
            courier: ship.courier,
            trackingNo: ship.trackingNo,
            status: ship.status,
            eta: ship.eta,
          }
        : null,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    };
  });

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}

export async function getOrderById(input: {
  orderId: string;
  requesterId: string;
  requesterRole: UserRole;
}) {
  const order = await Order.findById(input.orderId);
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  if (
    input.requesterRole === 'customer' &&
    order.customerId.toString() !== input.requesterId
  ) {
    throw new AppError(403, 'FORBIDDEN', 'You can only view your own orders');
  }

  const ship = await Shipment.findOne({ orderId: order._id });
  return {
    id: order._id.toString(),
    orderNumber: order.orderNumber,
    customerId: order.customerId.toString(),
    items: order.items,
    channel: order.channel,
    status: order.status,
    totalPaise: order.totalPaise,
    totalRupees: paiseToRupees(order.totalPaise),
    shipment: ship
      ? {
          id: ship._id.toString(),
          courier: ship.courier,
          trackingNo: ship.trackingNo,
          status: ship.status,
          eta: ship.eta,
        }
      : null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export async function updateOrderStatus(input: {
  orderId: string;
  status: 'confirmed' | 'packed' | 'shipped' | 'delivered';
}) {
  const order = await Order.findById(input.orderId);
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }
  order.status = input.status;
  await order.save();
  return order;
}

export async function createCustomerOrder(input: {
  customerId: string;
  items: { productId: string; quantity: number }[];
}) {
  const productIds = input.items.map((i) => new Types.ObjectId(i.productId));
  const products = await Product.find({ _id: { $in: productIds }, isActive: true });
  const prodMap = new Map(products.map((p) => [p._id.toString(), p]));

  let totalPaise = 0;
  const orderItems = input.items.map((reqItem) => {
    const prod = prodMap.get(reqItem.productId);
    if (!prod) {
      throw new AppError(404, 'NOT_FOUND', `Product ${reqItem.productId} not found`);
    }
    totalPaise += prod.pricePaise * reqItem.quantity;
    return {
      productId: prod._id,
      name: prod.name,
      quantity: reqItem.quantity,
      unitPricePaise: prod.pricePaise,
    };
  });

  const orderNumber = `ORD-2026-${String(Date.now()).slice(-6)}`;
  const order = await Order.create({
    orderNumber,
    customerId: new Types.ObjectId(input.customerId),
    items: orderItems,
    channel: 'app',
    status: 'pending',
    totalPaise,
  });

  return {
    id: order._id.toString(),
    orderNumber: order.orderNumber,
    status: order.status,
    totalPaise: order.totalPaise,
    totalRupees: paiseToRupees(order.totalPaise),
    items: order.items,
    createdAt: order.createdAt,
  };
}
