import { z } from 'zod';

export const invoiceNumberParamSchema = z.object({
  invoiceNumber: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[A-Z0-9\-]+$/, 'Invalid invoice number format'),
});

export const trackingIdParamSchema = z.object({
  trackingId: z.string().min(1).max(100),
});

export const orderIdParamSchema = z.object({
  orderId: z.string().min(1).max(100),
});

export const adminInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  search: z.string().max(100).optional(),
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
  paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(),
  orderStatus: z.enum([
    'PENDING', 'PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'CONFIRMED', 'PROCESSING',
    'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'FAILED',
    'RETURNED', 'REFUNDED',
  ]).optional(),
  invoiceStatus: z.enum(['issued', 'void']).optional(),
  paymentMethod: z.enum(['COD', 'BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA', 'STRIPE']).optional(),
  sort: z.enum(['newest', 'oldest', 'total-asc', 'total-desc']).default('newest').optional(),
});

export const voidInvoiceSchema = z.object({
  reason: z.string().max(1000).optional(),
});
