import { Order } from '../models/Order.js';
import { Invoice } from '../models/Invoice.js';
import { InvoiceCounter } from '../models/InvoiceCounter.js';
import { InvoiceSettings } from '../models/InvoiceSettings.js';
import mongoose, { ClientSession } from 'mongoose';
import { randomBytes } from 'node:crypto';

const ALPHANUMERIC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRandom(length: number): string {
  const bytes = randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += ALPHANUMERIC[bytes[i] % ALPHANUMERIC.length];
  }
  return result;
}

export function generateOrderId(): string {
  const now = new Date();
  const date =
    now.getFullYear().toString() +
    (now.getMonth() + 1).toString().padStart(2, '0') +
    now.getDate().toString().padStart(2, '0');
  return `ORD-${date}-${generateRandom(5)}`;
}

export function generateTrackingId(): string {
  return `GT-${generateRandom(10)}`;
}

export function toMinor(amount: number): number {
  return Math.round(Number(amount) * 100);
}

export function fromMinor(minor: number): number {
  return Number(minor) / 100;
}

/**
 * Atomically allocate the next invoice sequence number for the current year.
 * Uses findOneAndUpdate with $inc so concurrent requests never collide.
 * Sequence never resets within a year, so cancelled order numbers are never reused.
 */
export async function allocateInvoiceNumber(prefix = 'INV'): Promise<string> {
  const year = new Date().getFullYear().toString();
  const counter = await InvoiceCounter.findOneAndUpdate(
    { _id: `invoice-${year}` },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean();
  const sequence = Number(counter?.sequence ?? 1);
  return `${prefix}-${year}-${String(sequence).padStart(6, '0')}`;
}

export async function createInvoiceForOrder(orderId: string, session?: ClientSession) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    const err: any = new Error('Invalid order ID');
    err.statusCode = 400;
    throw err;
  }

  const order = await Order.findById(orderId)
    .populate('user', 'name email')
    .lean();
  if (!order) {
    const err: any = new Error('Order not found');
    err.statusCode = 404;
    throw err;
  }

  const existingInvoice = await Invoice.findOne({ order: order._id }).lean();
  if (existingInvoice) {
    return existingInvoice;
  }

  const populatedUser = order.user as unknown as {
    _id: mongoose.Types.ObjectId;
    name?: string;
    email?: string;
  } | null;
  const customerId = populatedUser?._id || order.user;
  const settings = await InvoiceSettings.findOne().lean();

  const trackingId = order.trackingId || generateTrackingId();

  const invoiceData = {
    order: order._id,
    orderNumber: order.orderNumber,
    trackingId,
    customer: customerId,
    customerSnapshot: {
      name: `${order.shippingAddress?.firstName || ''} ${order.shippingAddress?.lastName || ''}`.trim() || populatedUser?.name || 'Valued Customer',
      email: populatedUser?.email || undefined,
      shippingAddress: order.shippingAddress || {},
    },
    storeSnapshot: {
      name: settings?.storeName || 'GlowTeva Organics',
      website: settings?.storeWebsite || undefined,
      logo: settings?.storeLogo || undefined,
      address: settings?.businessAddress || undefined,
      contactEmail: settings?.contactEmail || undefined,
      contactPhone: settings?.contactPhone || undefined,
      footerMessage: settings?.footerMessage || undefined,
      returnPolicy: settings?.returnPolicy || undefined,
    },
    items: order.items.map((item: any) => ({
      name: item.name,
      sku: item.sku || '',
      variant: item.selectedOptions || {},
      thumbnail: item.thumbnail || undefined,
      quantity: item.quantity,
      unitPriceMinor: toMinor(item.price),
      lineTotalMinor: toMinor(item.subtotal ?? item.price * item.quantity),
    })),
    subtotalMinor: toMinor(order.subtotal),
    discountsMinor: toMinor(order.discount),
    shippingChargesMinor: toMinor(order.shippingCost),
    taxMinor: toMinor(order.tax),
    totalMinor: toMinor(order.total),
    currency: settings?.currency || 'PKR',
    paymentMethod: order.paymentMethod || 'COD',
    paymentStatus: order.paymentStatus || 'pending',
    invoiceStatus: 'issued' as const,
    issuedAt: new Date(),
  };

  const invoiceOptions = session ? { session } : undefined;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const invoiceNumber = await allocateInvoiceNumber(settings?.invoicePrefix || 'INV');
    try {
      const [invoice] = await Invoice.create([{ ...invoiceData, invoiceNumber }], invoiceOptions);
      await Order.findByIdAndUpdate(
        order._id,
        { invoiceStatus: 'issued', invoiceNumber, trackingId },
        { session }
      );
      return invoice;
    } catch (err) {
      if (err && typeof err === 'object' && 'code' in err && err.code === 11000) {
        const existing = await Invoice.findOne({ order: order._id }).session(session || null);
        if (existing) return existing;
        if (attempt < 2) continue;
      }
      throw err;
    }
  }
  throw new Error(`Unable to allocate an invoice number for order ${order.orderNumber}`);
}

export async function reconcileInvoiceForOrder(orderId: string) {
  const order = await Order.findById(orderId);
  if (!order) {
    const err: any = new Error('Order not found');
    err.statusCode = 404;
    throw err;
  }
  const existing = await Invoice.findOne({ order: order._id });
  if (existing) {
    if (existing.invoiceStatus === 'void') {
      const err: any = new Error('A void invoice cannot be reconciled');
      err.statusCode = 409;
      throw err;
    }
    return existing;
  }
  return createInvoiceForOrder(orderId);
}

export async function syncInvoicePaymentStatus(orderId: string, paymentStatus: string) {
  await Invoice.updateOne({ order: orderId }, { $set: { paymentStatus } });
}

export async function voidInvoice(invoiceNumber: string, adminId: string, reason?: string) {
  const invoice = await Invoice.findOne({ invoiceNumber });
  if (!invoice) {
    const err: any = new Error('Invoice not found');
    err.statusCode = 404;
    throw err;
  }
  if (invoice.invoiceStatus === 'void') {
    return invoice;
  }
  invoice.invoiceStatus = 'void';
  await invoice.save();

  await Order.findByIdAndUpdate(invoice.order, {
    invoiceStatus: 'void',
    $push: {
      statusHistory: {
        status: 'INVOICE_VOIDED',
        note: reason || 'Invoice voided',
        updatedBy: adminId,
        createdAt: new Date(),
      },
    },
  });

  return invoice;
}
