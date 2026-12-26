import mongoose, { Document, Schema, Types } from 'mongoose';

export type ShipmentStatus =
  | 'label_created'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface IShipment extends Document {
  orderId: Types.ObjectId;
  courier: string;
  trackingNo: string;
  status: ShipmentStatus;
  eta: Date;
  createdAt: Date;
  updatedAt: Date;
}

const shipmentSchema = new Schema<IShipment>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    courier: {
      type: String,
      required: true,
      trim: true,
    },
    trackingNo: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ['label_created', 'in_transit', 'out_for_delivery', 'delivered', 'cancelled'],
      required: true,
    },
    eta: {
      type: Date,
      required: true,
    },
  },
  {
    collection: 'shipments',
    timestamps: true,
  },
);

export const Shipment = mongoose.model<IShipment>('Shipment', shipmentSchema);
