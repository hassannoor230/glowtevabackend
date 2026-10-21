import mongoose, { Document, Schema } from 'mongoose';

export interface IInvoiceItemSnapshot {
  name: string;
  sku: string;
  variant: Record<string, string>;
  thumbnail?: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

export interface IInvoice extends Document {
  order: mongoose.Types.ObjectId;
  invoiceNumber: string;
  orderNumber: string;
  trackingId: string;
  customer: mongoose.Types.ObjectId;
  customerSnapshot: {
    name: string;
    email?: string;
    shippingAddress: Record<string, string>;
  };
  storeSnapshot: {
    name: string;
    website?: string;
    logo?: string;
    address?: string;
    contactEmail?: string;
    contactPhone?: string;
    footerMessage?: string;
    returnPolicy?: string;
  };
  items: IInvoiceItemSnapshot[];
  subtotalMinor: number;
  discountsMinor: number;
  shippingChargesMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  paymentMethod: string;
  paymentStatus: string;
  invoiceStatus: 'issued' | 'void';
  issuedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    trackingId: { type: String, required: true, unique: true, index: true },
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customerSnapshot: {
      name: { type: String, required: true },
      email: String,
      shippingAddress: { type: Schema.Types.Mixed, required: true },
    },
    storeSnapshot: {
      name: { type: String, required: true },
      website: String,
      logo: String,
      address: String,
      contactEmail: String,
      contactPhone: String,
      footerMessage: String,
      returnPolicy: String,
    },
    items: {
      type: [{
        name: { type: String, required: true },
        sku: { type: String, default: '' },
        variant: { type: Schema.Types.Mixed, default: {} },
        thumbnail: String,
        quantity: { type: Number, required: true, min: 1 },
        unitPriceMinor: { type: Number, required: true, min: 0 },
        lineTotalMinor: { type: Number, required: true, min: 0 },
      }],
      required: true,
    },
    subtotalMinor: { type: Number, required: true, min: 0 },
    discountsMinor: { type: Number, required: true, min: 0, default: 0 },
    shippingChargesMinor: { type: Number, required: true, min: 0, default: 0 },
    taxMinor: { type: Number, required: true, min: 0, default: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'PKR' },
    paymentMethod: { type: String, required: true },
    paymentStatus: { type: String, required: true },
    invoiceStatus: { type: String, enum: ['issued', 'void'], default: 'issued', required: true },
    issuedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

invoiceSchema.index({ customer: 1, issuedAt: -1 });
invoiceSchema.index({ paymentStatus: 1, issuedAt: -1 });

export const Invoice = mongoose.model<IInvoice>('Invoice', invoiceSchema);
