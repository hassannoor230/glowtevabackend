import mongoose from 'mongoose';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  generateOrderId,
  generateTrackingId,
  toMinor,
  fromMinor,
  allocateInvoiceNumber,
  createInvoiceForOrder,
  reconcileInvoiceForOrder,
  syncInvoicePaymentStatus,
  voidInvoice,
} from '../src/services/invoiceService.js';
import { Order } from '../src/models/Order.js';
import { Invoice } from '../src/models/Invoice.js';
import { User } from '../src/models/User.js';

const userId = new mongoose.Types.ObjectId();
const productId = new mongoose.Types.ObjectId();

function buildOrder(overrides: Record<string, unknown> = {}) {
  return {
    user: userId,
    orderNumber: (overrides.orderNumber as string) || 'ORD-20260101-AAAAA',
    trackingId: (overrides.trackingId as string) || 'GT-AAAAAAAAAA',
    invoiceStatus: 'pending' as const,
    items: [
      {
        product: productId,
        name: 'Test Product',
        slug: 'test-product',
        thumbnail: 'https://example.com/img.jpg',
        price: 100,
        sku: 'SKU-001',
        quantity: 2,
        subtotal: 200,
      },
    ],
    subtotal: 200,
    shippingCost: 0,
    discount: 0,
    tax: 0,
    total: 200,
    shippingAddress: {
      firstName: 'Test',
      lastName: 'User',
      street: '123 Test St',
      city: 'Lahore',
      state: 'Punjab',
      postalCode: '54000',
      country: 'Pakistan',
    },
    paymentStatus: 'pending' as const,
    paymentMethod: 'COD' as const,
    orderStatus: 'PENDING' as const,
    statusHistory: [],
    ...overrides,
  };
}

describe('invoiceService', () => {
  let order: mongoose.Types.Document;

  beforeAll(async () => {
    await mongoose.connect(process.env.MEMORY_MONGO_URI!);
    await User.create({
      _id: userId,
      name: 'Test User',
      email: 'test@example.com',
      password: 'password123',
      role: 'user',
      addresses: [],
      wishlist: [],
      isActive: true,
    });
    order = await Order.create(buildOrder());
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  describe('generateOrderId', () => {
    it('returns ORD-YYYYMMDD-5alphanum', () => {
      const id = generateOrderId();
      expect(id).toMatch(/^ORD-\d{8}-[A-Z2-9]{5}$/);
    });
  });

  describe('generateTrackingId', () => {
    it('returns GT-10alphanum', () => {
      const id = generateTrackingId();
      expect(id).toMatch(/^GT-[A-Z2-9]{10}$/);
    });
  });

  describe('toMinor / fromMinor', () => {
    it('converts to and from minor units', () => {
      expect(toMinor(100.5)).toBe(10050);
      expect(toMinor(100)).toBe(10000);
      expect(fromMinor(10050)).toBe(100.5);
    });
  });

  describe('allocateInvoiceNumber', () => {
    it('allocates sequential INV-YYYY-000001 numbers', async () => {
      const first = await allocateInvoiceNumber();
      expect(first).toMatch(/^INV-\d{4}-000001$/);
      const second = await allocateInvoiceNumber();
      expect(second).toMatch(/^INV-\d{4}-000002$/);
      expect(second).not.toBe(first);
    });

    it('supports a custom prefix', async () => {
      const custom = await allocateInvoiceNumber('RCPT');
      expect(custom).toMatch(/^RCPT-\d{4}-\d{6}$/);
    });
  });

  describe('createInvoiceForOrder', () => {
    it('throws 400 for invalid order id', async () => {
      try {
        await createInvoiceForOrder('not-an-objectid');
        expect.unreachable();
      } catch (err: any) {
        expect(err.statusCode).toBe(400);
        expect(err.message).toBe('Invalid order ID');
      }
    });

    it('throws 404 for missing order', async () => {
      try {
        await createInvoiceForOrder(new mongoose.Types.ObjectId().toString());
        expect.unreachable();
      } catch (err: any) {
        expect(err.statusCode).toBe(404);
        expect(err.message).toBe('Order not found');
      }
    });

    it('creates an invoice with correct totals and sequential number', async () => {
      const invoice = await createInvoiceForOrder(order._id.toString());
      expect(invoice.invoiceNumber).toMatch(/^INV-\d{4}-\d{6}$/);
      expect(invoice.orderNumber).toBe(order.orderNumber);
      expect(invoice.trackingId).toBe(order.trackingId);
      expect(invoice.totalMinor).toBe(toMinor(order.total));
      expect(invoice.subtotalMinor).toBe(toMinor(order.subtotal));
      expect(invoice.paymentStatus).toBe('pending');
      expect(invoice.invoiceStatus).toBe('issued');
      expect(invoice.items).toHaveLength(1);
      expect(invoice.customerSnapshot.name).toBeTruthy();
    });

    it('dedupes: creating twice returns the same invoice', async () => {
      const first = await createInvoiceForOrder(order._id.toString());
      const second = await createInvoiceForOrder(order._id.toString());
      expect(second.invoiceNumber).toBe(first.invoiceNumber);
      expect(second._id.toString()).toBe(first._id.toString());
    });

    it('uses order.trackingId when present', async () => {
      const customOrder = await Order.create(
        buildOrder({ orderNumber: 'ORD-20260102-BBBBB', trackingId: 'GT-CUSTOMID01' })
      );
      const invoice = await createInvoiceForOrder(customOrder._id.toString());
      expect(invoice.trackingId).toBe('GT-CUSTOMID01');
      await customOrder.deleteOne();
    });
  });

  describe('reconcileInvoiceForOrder', () => {
    it('creates an invoice when none exists', async () => {
      const fresh = await Order.create(
        buildOrder({ orderNumber: 'ORD-20260103-CCCCC', trackingId: 'GT-RECONC001' })
      );
      const invoice = await reconcileInvoiceForOrder(fresh._id.toString());
      expect(invoice.invoiceNumber).toMatch(/^INV-\d{4}-\d{6}$/);
      await fresh.deleteOne();
    });

    it('returns existing invoice without creating a new one', async () => {
      const existing = await Invoice.findOne({ order: order._id });
      expect(existing).toBeTruthy();
      const reconciled = await reconcileInvoiceForOrder(order._id.toString());
      expect(reconciled.invoiceNumber).toBe(existing?.invoiceNumber);
    });

    it('throws 409 if existing invoice is void', async () => {
      const voided = await Order.create(
        buildOrder({ orderNumber: 'ORD-20260104-DDDDD', trackingId: 'GT-VOID001' })
      );
      const inv = await createInvoiceForOrder(voided._id.toString());
      inv.invoiceStatus = 'void';
      await inv.save();
      try {
        await reconcileInvoiceForOrder(voided._id.toString());
        expect.unreachable();
      } catch (err: any) {
        expect(err.statusCode).toBe(409);
        expect(err.message).toBe('A void invoice cannot be reconciled');
      }
      await voided.deleteOne();
    });
  });

  describe('syncInvoicePaymentStatus', () => {
    it('updates payment status on the invoice', async () => {
      await syncInvoicePaymentStatus(order._id.toString(), 'paid');
      const invoice = await Invoice.findOne({ order: order._id });
      expect(invoice?.paymentStatus).toBe('paid');
    });
  });

  describe('voidInvoice', () => {
    it('marks invoice void and updates order invoiceStatus', async () => {
      const toVoid = await Order.create(
        buildOrder({ orderNumber: 'ORD-20260105-EEEEE', trackingId: 'GT-VOID002' })
      );
      const inv = await createInvoiceForOrder(toVoid._id.toString());
      const result = await voidInvoice(inv.invoiceNumber, userId.toString(), 'Customer request');
      expect(result.invoiceStatus).toBe('void');

      const updatedOrder = await Order.findById(toVoid._id);
      expect(updatedOrder?.invoiceStatus).toBe('void');

      // idempotent: voiding again returns same void invoice
      const again = await voidInvoice(inv.invoiceNumber, userId.toString());
      expect(again.invoiceStatus).toBe('void');

      await toVoid.deleteOne();
    });

    it('throws 404 for unknown invoice number', async () => {
      try {
        await voidInvoice('INV-2026-999999', userId.toString());
        expect.unreachable();
      } catch (err: any) {
        expect(err.statusCode).toBe(404);
        expect(err.message).toBe('Invoice not found');
      }
    });
  });
});
